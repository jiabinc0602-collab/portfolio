"""Train the original NumPy classifier and export browser weights and held-out fixtures."""
import argparse
import gzip
import json
from pathlib import Path
import struct
import sys
import time

import numpy as np

DIMS = [784, 128, 64, 10]
CLASSES = ["T-shirt/top", "Trouser", "Pullover", "Dress", "Coat", "Sandal",
           "Shirt", "Sneaker", "Bag", "Ankle boot"]


def read_split(root, prefix):
    with gzip.open(root / f"{prefix}-images-idx3-ubyte.gz", "rb") as file:
        magic, count, height, width = struct.unpack(">IIII", file.read(16))
        if (magic, height, width) != (2051, 28, 28):
            raise ValueError("Invalid Fashion-MNIST image header")
        images = np.frombuffer(file.read(), dtype=np.uint8).reshape(count, 784)
    with gzip.open(root / f"{prefix}-labels-idx1-ubyte.gz", "rb") as file:
        if struct.unpack(">II", file.read(8)) != (2049, count):
            raise ValueError("Invalid Fashion-MNIST label header")
        labels = np.frombuffer(file.read(), dtype=np.uint8)
    if labels.shape != (count,) or labels.max() >= len(CLASSES):
        raise ValueError("Invalid label data")
    return images, labels


def export(args):
    if args.epochs < 1 or args.batch_size < 1:
        raise SystemExit("Epochs and batch size must be positive.")
    sys.path.insert(0, str(args.repo.resolve()))
    from neural_network import DeepNeuralNetwork, one_hot

    start = time.monotonic()
    np.random.seed(args.seed)
    train, labels = read_split(args.data, "train")
    test, truth = read_split(args.data, "t10k")
    model = DeepNeuralNetwork(DIMS)
    model.params = {key: value.astype(np.float32) for key, value in model.params.items()}
    rng = np.random.default_rng(args.seed)
    for epoch in range(args.epochs):
        order = rng.permutation(len(train))
        for begin in range(0, len(train), args.batch_size):
            batch = order[begin:begin + args.batch_size]
            x = np.ascontiguousarray(train[batch].T, dtype=np.float32) / 255
            y = one_hot(labels[batch], 10).astype(np.float32)
            scores, caches = model.forward_propagation(x)
            gradients = model.backward_propagation(scores, y, caches)
            model.update_parameters(gradients, 0.1)
        if (epoch + 1) % max(1, args.epochs // 10) == 0:
            print(f"Pass {epoch + 1}/{args.epochs} ({time.monotonic() - start:.1f}s)", flush=True)

    predictions = np.concatenate([
        model.predict(test[begin:begin + 512].T.astype(np.float32) / 255)
        for begin in range(0, len(test), 512)
    ])
    accuracy = float(np.mean(predictions == truth))
    args.output.mkdir(parents=True, exist_ok=True)
    with (args.output / "weights.f32").open("wb") as file:
        for index in range(1, len(DIMS)):
            for kind in ("W", "b"):
                model.params[f"{kind}{index}"].astype("<f4").tofile(file)

    samples = []
    for label in range(len(CLASSES)):
        index = int(np.flatnonzero(truth == label)[0])
        pixels = test[index]
        probabilities, caches = model.forward_propagation(pixels.astype(np.float32)[:, None] / 255)
        samples.append({"index": index, "label": label, "pixels": pixels.tolist(),
                        "probabilities": probabilities[:, 0].tolist(),
                        "logits": caches[-1][-1][:, 0].tolist(),
                        "prediction": int(np.argmax(probabilities))})
    manifest = {"version": 1, "dimensions": DIMS, "classes": CLASSES, "testAccuracy": accuracy,
                "seed": args.seed, "epochs": args.epochs, "batchSize": args.batch_size,
                "samples": samples}
    (args.output / "manifest.json").write_text(json.dumps(manifest, separators=(",", ":")) + "\n")
    print(f"Held-out test accuracy: {accuracy:.2%} across {len(test):,} examples")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", type=Path, required=True)
    parser.add_argument("--data", type=Path, required=True, help="Directory containing the four original gzip IDX files")
    parser.add_argument("--output", type=Path, default=Path("public/models/fashion"))
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--epochs", type=int, default=2000)
    parser.add_argument("--batch-size", type=int, default=60000)
    export(parser.parse_args())
