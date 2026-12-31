# Sharpness Scoring

Ranks a folder of images by sharpness using Laplacian variance. It uses the same formula as the in-browser [Sharpness Scorer](https://vantage.lodonu.dev/sharpness-scorer).

```bash
pip install numpy pillow

python3 scorer.py path/to/frames                               # rank everything
python3 scorer.py path/to/frames --top 10 --copy-to keepers/   # copy the best 10
```

Scores are relative: compare images of the same scene and size. Noise and busy textures also raise the score.
