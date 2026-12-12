# Portfolio media and model artifacts

## Project previews

The gallery reads `src/data/project-media.json`. Store files in `public/media/projects/`. Use a 1.42:1 viewport (1080 × 760 works well), a WebP poster, and an accessible description in the record’s `alt`. For video, provide a silent WebM and an H.264 MP4 with the same framing. Listing those filenames under `videos` enables mouse-hover playback and a play control for touch, keyboard, and reduced-motion preferences. Omit `videos` for a static preview.

| Project | Poster | Optional clips | Capture |
| --- | --- | --- | --- |
| Neural Chess Evaluator | `chess.webp` | `chess.webm`, `chess.mp4` | Portfolio’s actual chess board and ONNX evaluation. Starting position followed by e4, e5, and Nf3. |
| Earnings Call Alpha Signals | `earnings.webp` | `earnings.webm`, `earnings.mp4` | Live overview, positive-signal screener filter, and the detail view for the selected public call. The deployed page contains a stray leading hosting log. The capture excludes that text. [Public dashboard](https://earnings-call-dashboard.vercel.app/) |
| Lemontree Pantryhub | `pantryhub.webp` | `pantryhub.webm`, `pantryhub.mp4` | Public homepage opening the Government dashboard’s aggregate food-access overview. The clip skips the loading interval. [Public homepage](https://lemontreehackathon.vercel.app/) |

To make a new clip, record only the application viewport while signed out. Capture a poster from the initial state. Trim loading frames from the start and use roughly five seconds of interaction. Example encodes for a source clip named `capture.webm`:

```sh
ffmpeg -i capture.webm -t 5 -vf 'scale=960:-2' -an -c:v libvpx-vp9 -crf 32 -b:v 0 earnings.webm
ffmpeg -i capture.webm -t 5 -vf 'scale=960:-2' -an -c:v libx264 -crf 23 -pix_fmt yuv420p -movflags +faststart earnings.mp4
```

## About photos

Create `public/media/about/` when the photos arrive. Use `portrait.webp` (4:5, about 800 × 1000) and `casual.webp` (4:3, about 960 × 720). Remove sensitive EXIF metadata before export. Replace the contents of the `#portrait` and `#casual-photo` figures in `about.html`, keeping their classes and dimensions:

```html
<img src="%BASE_URL%media/about/portrait.webp" width="800" height="1000" alt="Jia Bin Chen">
<img src="%BASE_URL%media/about/casual.webp" width="960" height="720" loading="lazy" alt="Describe the actual photo here">
```

## Branding sources

The display uses static, segmented pixel-art versions of three public company marks in `public/media/brands/`. Each fills the same 24 × 24 tile grid and uses a palette derived from the original. Their respective owners retain the trademarks.

- [IAMBIC Precision Fit’s App Store listing](https://apps.apple.com/us/app/iambic-precision-fit/id6805555544) supplies the same red app icon as the design reference.
- [DataAnnotation’s official site](https://www.dataannotation.tech/) supplies the [standalone DA touch icon](https://www.dataannotation.tech/webclip.png).
- [Citigroup’s public site](https://www.citigroup.com/citi/), which embeds the Citi SVG in its header.
- [Stony Brook University’s official marketing site](https://www.stonybrook.edu/marcom/) uses the same [transparent shield SVG](https://stonybrook.edu/_resources/images/sb-logo-shield-12.10.25.svg) beside the university name.

## Mini GPT

The browser assets are a **new training run**, seed 42, from [ml_practice at ce88f5a](https://github.com/jiabinc0602-collab/ml_practice/tree/ce88f5a8e1c30040e6b8c7d2b7bd70a5a778affc). The original notebook contains a recorded run and no checkpoint. The public releases and Actions artifact lists were empty when checked. The notebook does not pin dependencies.

The export loads the original model class definitions. It uses the checked-in Tiny Shakespeare file, the notebook’s sorted 65-character vocabulary and 90/10 text split, an 8-character context, 32 embedding dimensions, 4 heads, and 3 pre-RMSNorm blocks with half-paired RoPE. The notebook constructs a scheduler but never advances it, so the script keeps the notebook’s effective constant AdamW learning rate. Portable export uses explicit RMSNorm and position-indexed RoPE constants, with a dynamic sequence length from 1 to 8. The browser samples the next character from the last logit vector with temperature 1 by default, or uses an argmax at temperature 0.

From the portfolio root, in a Python 3.13 environment:

```sh
git clone https://github.com/jiabinc0602-collab/ml_practice.git /tmp/portfolio-ml
git -C /tmp/portfolio-ml checkout ce88f5a8e1c30040e6b8c7d2b7bd70a5a778affc
python -m pip install 'torch==2.14.1' 'numpy==2.5.4' 'onnx==1.23.2' 'onnxruntime==1.32.0'
python scripts/models/export_gpt.py --repo /tmp/portfolio-ml --save-checkpoint /tmp/portfolio-mini-gpt.pt
npm test
```

The full run took about 92 seconds on one CPU thread here. For a smoke export use `--steps 20 --output /tmp/gpt-smoke --fixtures /tmp/gpt-smoke/fixtures.json`. To export an existing trusted notebook `state_dict`, use `--checkpoint /path/to/weights.pt` instead of `--save-checkpoint`. The original notebook defines the token mapping by sorting the corpus characters. Supply a checkpoint only if it used that mapping and architecture.

The script writes `public/models/mini-gpt/model.onnx` (~387 KiB), `manifest.json`, and `tests/fixtures/mini-gpt.json`. It verifies Python ONNX Runtime logits, and `npm test` independently tests ONNX Runtime Web at sequence lengths 1, 5, and 8 using absolute and relative tolerances of `1e-4`. It also verifies 16 greedy continuation characters across context cropping. The model and runtime load on Generate.

## Fashion-MNIST

The shipped weights are a **new training run** using [fashion_categorizer at cc5011c](https://github.com/jiabinc0602-collab/fashion_categorizer/tree/cc5011c62f2cf3074ba03b51f23c3fb77a94c5f8). The original notebook’s 87.45% remains a historical result. The browser model reached 87.14% on all 10,000 official test images. It uses the original manually implemented NumPy forward/backward passes and learning rate, with float32 minibatches over 25 passes. The original training loop used 2,000 full-batch updates. There were no weights in the public repository history, releases, or Actions artifacts when checked.

```sh
git clone https://github.com/jiabinc0602-collab/fashion_categorizer.git /tmp/portfolio-fashion
git -C /tmp/portfolio-fashion checkout cc5011c62f2cf3074ba03b51f23c3fb77a94c5f8
python -m pip install 'numpy==2.5.4' 'pandas==3.1.1'
mkdir -p /tmp/portfolio-fashion-data
for file in train-images-idx3-ubyte.gz train-labels-idx1-ubyte.gz t10k-images-idx3-ubyte.gz t10k-labels-idx1-ubyte.gz; do
  curl -fL "https://raw.githubusercontent.com/zalandoresearch/fashion-mnist/master/data/fashion/$file" \
    -o "/tmp/portfolio-fashion-data/$file"
done
OPENBLAS_NUM_THREADS=2 python scripts/models/export_fashion.py \
  --repo /tmp/portfolio-fashion --data /tmp/portfolio-fashion-data --epochs 25 --batch-size 256
npm test
```

This run took about eight seconds on CPU here. For a full-batch run use `--epochs 2000 --batch-size 60000` and allow substantially more memory and time. The script uses the 60,000/10,000 official split, row-major pixels divided by 255, row-per-output weights and one bias per row, ReLU for the two hidden layers, and a max-shifted softmax over the output. It writes `public/models/fashion/weights.f32` (~428 KiB), plus a manifest with ten held-out sample images, labels, and reference outputs. The repository ships only those ten sample images under the [Fashion-MNIST MIT license](https://github.com/zalandoresearch/fashion-mnist/blob/master/LICENSE). `npm test` compares logits at `3e-5` absolute and `1e-5` relative tolerance, probabilities at `3e-6` absolute tolerance, and the ten predicted class IDs. Weights load on Classify image.
