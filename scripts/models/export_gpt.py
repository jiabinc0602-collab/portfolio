"""Train or export the Mini GPT from the original ml_practice notebook."""
import argparse
import ast
import hashlib
import json
from pathlib import Path
import time

import numpy as np
import onnx
import onnxruntime as ort
import torch
from torch import nn
from torch.nn import functional as F

CONTEXT, WIDTH, HEADS, LAYERS = 8, 32, 4, 3
CLASSES = {"RotaryPositionalEmbeddings", "Head", "MultiHeadAttention", "FeedForward",
           "Block", "GPTLanguageModel"}


def notebook_model(repo, vocabulary):
    notebook = json.loads((repo / "transformer.ipynb").read_text())
    classes = {}
    for cell in notebook["cells"]:
        if cell["cell_type"] != "code":
            continue
        for node in ast.parse("".join(cell["source"])).body:
            if isinstance(node, ast.ClassDef) and node.name in CLASSES:
                classes[node.name] = node
    if set(classes) != CLASSES:
        raise ValueError("The checkout does not contain the expected notebook architecture.")
    scope = dict(torch=torch, nn=nn, F=F, n_embd=WIDTH, block_size=CONTEXT)
    # Load only the six trusted class definitions from the original source notebook.
    for node in classes.values():
        exec(compile(ast.Module(body=[node], type_ignores=[]), "transformer.ipynb", "exec"), scope)
    return scope["GPTLanguageModel"](len(vocabulary), CONTEXT, WIDTH, HEADS, LAYERS)


class ExportRotary(nn.Module):
    def __init__(self, width, base):
        super().__init__()
        self.half = width // 2
        theta = 1 / (base ** (torch.arange(0, width, 2).float() / width))
        angles = torch.arange(CONTEXT).float()[:, None] * theta
        angles = torch.cat((angles, angles), dim=-1)
        self.register_buffer("cos", angles.cos())
        self.register_buffer("sin", angles.sin())

    def forward(self, x):
        rotated = torch.cat((-x[..., self.half:], x[..., :self.half]), dim=-1)
        return x * self.cos[:x.shape[1]] + rotated * self.sin[:x.shape[1]]


class ExportRMS(nn.Module):
    def __init__(self, original):
        super().__init__()
        self.weight = original.weight
        self.eps = original.eps

    def forward(self, x):
        eps = self.eps if self.eps is not None else torch.finfo(x.dtype).eps
        return x * torch.rsqrt(x.square().mean(dim=-1, keepdim=True) + eps) * self.weight


def prepare_export(model):
    for parent in list(model.modules()):
        for name, child in list(parent.named_children()):
            if child.__class__.__name__ == "RotaryPositionalEmbeddings":
                setattr(parent, name, ExportRotary(child.d, child.base))
            if isinstance(child, nn.RMSNorm):
                setattr(parent, name, ExportRMS(child))


def train(model, data, steps, device):
    model.to(device)
    train_data = data[:int(len(data) * 0.9)].to(device)
    offsets = torch.arange(CONTEXT, device=device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=1e-3, weight_decay=0.1)
    # The notebook constructs a cosine scheduler, but its training cell never advances it.
    start = time.monotonic()
    for step in range(steps):
        ix = torch.randint(len(train_data) - CONTEXT, (32,), device=device)
        indices = ix[:, None] + offsets
        logits = model(train_data[indices])
        loss = F.cross_entropy(logits.flatten(0, 1), train_data[indices + 1].reshape(-1))
        optimizer.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
        optimizer.step()
        if (step + 1) % max(1, steps // 10) == 0:
            print(f"Step {step + 1}/{steps}, loss {loss.item():.4f} ({time.monotonic() - start:.1f}s)", flush=True)
    return model.cpu()


def original_logits(model, ids):
    # Clear the notebook's nonpersistent cache before changing sequence lengths.
    for module in model.modules():
        if module.__class__.__name__ == "RotaryPositionalEmbeddings":
            module.cos_cached = None
            module.sin_cached = None
    return model(ids)


@torch.no_grad()
def export(args):
    torch.set_num_threads(args.threads)
    torch.manual_seed(args.seed)
    corpus = (args.repo / "input.txt").read_text(encoding="utf-8")
    vocabulary = sorted(set(corpus))
    if len(vocabulary) != 65 or vocabulary[0] != "\n" or len(corpus) != 1115394:
        raise ValueError("Expected the original Tiny Shakespeare corpus.")
    stoi = {char: index for index, char in enumerate(vocabulary)}
    model = notebook_model(args.repo, vocabulary)
    if args.checkpoint:
        checkpoint = torch.load(args.checkpoint, map_location="cpu", weights_only=True)
        model.load_state_dict(checkpoint)
        provenance = "supplied checkpoint"
        steps = None
    else:
        if args.steps < 1:
            raise ValueError("Training steps must be positive.")
        with torch.enable_grad():
            model = train(model, torch.tensor([stoi[char] for char in corpus]), args.steps, args.device)
        provenance = "new training run"
        steps = args.steps
        if args.save_checkpoint:
            torch.save(model.state_dict(), args.save_checkpoint)

    model.eval()
    dims = [torch.tensor([[stoi[char] for char in prompt]]) for prompt in ["\n", "To be", "To be, o"]]
    fixtures = [{"ids": ids[0].tolist(), "logits": original_logits(model, ids)[0].tolist()} for ids in dims]
    prefix = "To be"
    history = [stoi[char] for char in prefix]
    generated = []
    for _ in range(16):
        idx = torch.tensor([history[-CONTEXT:]])
        token = int(original_logits(model, idx)[0, -1].argmax())
        generated.append(token)
        history.append(token)

    prepare_export(model)
    args.output.mkdir(parents=True, exist_ok=True)
    path = args.output / "model.onnx"
    torch.onnx.export(model, (dims[-1],), str(path), input_names=["ids"], output_names=["logits"],
                      dynamic_axes={"ids": {1: "sequence"}, "logits": {1: "sequence"}},
                      opset_version=17, dynamo=False)
    onnx.checker.check_model(path)
    session_options = ort.SessionOptions()
    session_options.intra_op_num_threads = 1
    session = ort.InferenceSession(str(path), session_options, providers=["CPUExecutionProvider"])
    for ids, fixture in zip(dims, fixtures):
        logits, = session.run(["logits"], {"ids": ids.numpy()})
        np.testing.assert_allclose(logits[0], fixture["logits"], rtol=1e-4, atol=1e-4)

    manifest = {"version": 1, "context": CONTEXT, "vocabulary": vocabulary, "defaultPrompt": prefix,
                "parameters": sum(p.numel() for p in model.parameters()), "provenance": provenance,
                "steps": steps, "seed": args.seed, "corpusSha256": hashlib.sha256(corpus.encode()).hexdigest()}
    (args.output / "manifest.json").write_text(json.dumps(manifest, separators=(",", ":")) + "\n")
    args.fixtures.parent.mkdir(parents=True, exist_ok=True)
    args.fixtures.write_text(json.dumps({"cases": fixtures, "greedy": {"prompt": prefix, "tokens": generated}},
                                        separators=(",", ":")) + "\n")
    print(f"Verified ONNX export: {path.stat().st_size:,} bytes, {manifest['parameters']:,} parameters")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", type=Path, required=True)
    parser.add_argument("--output", type=Path, default=Path("public/models/mini-gpt"))
    parser.add_argument("--fixtures", type=Path, default=Path("tests/fixtures/mini-gpt.json"))
    parser.add_argument("--steps", type=int, default=10000)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--device", choices=("cpu", "cuda"), default="cpu")
    parser.add_argument("--threads", type=int, default=1)
    parser.add_argument("--checkpoint", type=Path, help="Optional trusted notebook state_dict instead of retraining")
    parser.add_argument("--save-checkpoint", type=Path, help="Optional output path for the new state_dict")
    export(parser.parse_args())
