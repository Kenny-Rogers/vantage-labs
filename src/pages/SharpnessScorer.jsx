import { useEffect, useMemo, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import DownloadButton from '../components/DownloadButton';
import { rankBySharpness, scoreImage, selectKeepers } from '../utils/sharpness';

const ACCEPT = 'image/jpeg,image/png,image/webp';
const ACCEPTED_TYPES = ACCEPT.split(',');

function SharpnessScorer() {
  const [items, setItems] = useState([]); // { id, file, url, width, height, sharpness }
  const [progress, setProgress] = useState(null); // { done, total } | null
  const [notice, setNotice] = useState(null);
  const [limit, setLimit] = useState(10);
  const [minScore, setMinScore] = useState(0);
  const [hot, setHot] = useState(false);

  // Bumped on clear/unmount so an in-flight batch can't restore cleared state.
  const generationRef = useRef(0);
  const urlsRef = useRef([]);
  const nextIdRef = useRef(1);

  const releaseUrls = () => {
    urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    urlsRef.current = [];
  };

  useEffect(
    () => () => {
      generationRef.current += 1;
      releaseUrls();
    },
    []
  );

  const ranked = useMemo(() => rankBySharpness(items), [items]);
  const keepers = useMemo(
    () => selectKeepers(ranked, { limit, minScore }),
    [ranked, limit, minScore]
  );
  const keeperIds = useMemo(() => new Set(keepers.map((k) => k.id)), [keepers]);
  const downloads = useMemo(
    () =>
      keepers.map((k, i) => ({
        blob: k.file,
        // The rank prefix sorts the ZIP and keeps duplicate names apart.
        zipName: `${String(i + 1).padStart(3, '0')}_${k.file.name}`,
      })),
    [keepers]
  );

  const busy = progress !== null;

  const addFiles = async (fileList) => {
    if (busy) return;
    const all = Array.from(fileList || []);
    const files = all.filter((f) => ACCEPTED_TYPES.includes(f.type));
    let skipped = all.length - files.length;
    if (all.length === 0) return;

    const gen = generationRef.current;
    setNotice(null);
    if (files.length > 0) setProgress({ done: 0, total: files.length });

    // One at a time: each decoded image is large, and this keeps peak memory
    // to a single full-resolution bitmap.
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const result = await scoreImage(file);
        if (gen !== generationRef.current) return;
        const url = URL.createObjectURL(file);
        urlsRef.current.push(url);
        const item = { id: nextIdRef.current++, file, url, ...result };
        setItems((prev) => [...prev, item]);
      } catch {
        if (gen !== generationRef.current) return;
        skipped += 1;
      }
      setProgress({ done: i + 1, total: files.length });
    }

    setProgress(null);
    if (skipped > 0) {
      setNotice(
        `Skipped ${skipped} file${skipped === 1 ? '' : 's'} that couldn't be read as JPG, PNG, or WebP.`
      );
    }
  };

  const clear = () => {
    generationRef.current += 1;
    releaseUrls();
    setItems([]);
    setProgress(null);
    setNotice(null);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setHot(false);
    addFiles(e.dataTransfer.files);
  };

  const picker = (
    <input
      type="file"
      accept={ACCEPT}
      multiple
      disabled={busy}
      aria-label="Choose images to score"
      className="ws-drop-input"
      onChange={(e) => {
        addFiles(e.target.files);
        e.target.value = ''; // allow picking the same files again
      }}
    />
  );

  return (
    <>
      <Helmet>
        <title>Sharpness Scorer · VantageLabs</title>
        <meta
          name="description"
          content="Rank a stack of images from sharpest to blurriest and keep the best ones. Runs entirely in your browser. No upload, no server."
        />
        <link rel="canonical" href="https://vantage.lodonu.dev/sharpness-scorer" />
      </Helmet>

      <div className="ws-pane-head">
        <span className="ws-pane-title">Sharpness Scorer</span>
        <span className="ws-pane-spacer" />
        {(items.length > 0 || busy) && (
          <button className="ws-btn" type="button" onClick={clear}>
            Clear all
          </button>
        )}
      </div>

      {items.length === 0 && !busy ? (
        <div className="ws-pane-body ws-pane-body-flex">
          <label
            className={`ws-drop${hot ? ' hot' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setHot(true);
            }}
            onDragLeave={() => setHot(false)}
            onDrop={onDrop}
          >
            {picker}
            <span className="ws-drop-text">
              <span className="ws-drop-title">
                Drop images to find the <span className="ws-accent-italic">sharpest</span>.
              </span>
              <span className="ws-drop-hint">
                JPG, PNG, or WebP. Works well on frames saved from Frame
                Extractor. Nothing leaves your device.
              </span>
              <span className="ws-drop-actions">
                <span className="ws-btn ws-btn-primary">Choose images</span>
                <span className="mono">or drag &amp; drop</span>
              </span>
              {notice && <span className="ws-drop-err mono">{notice}</span>}
            </span>
          </label>
        </div>
      ) : (
        <div className="ws-pane-body">
          {notice && (
            <p className="drop-warning" role="status" style={{ marginBottom: 16 }}>
              {notice}
            </p>
          )}
          <div className="ws-ext-layout">
            <div className="ws-col">
              <div className="ws-panel ws-panel-output">
                <div className="ws-panel-head">
                  <span className="ws-panel-t">Ranked</span>
                  <span className="mono" role="status">
                    {busy
                      ? `scoring ${progress.done} / ${progress.total}`
                      : `${items.length} image${items.length === 1 ? '' : 's'}, sharpest first`}
                  </span>
                </div>
                <div className="ws-panel-body ws-output-body">
                  <ol className="ws-frames-grid ws-rank-grid">
                    {ranked.map((item, i) => (
                      <li
                        key={item.id}
                        className="ws-frame-cell ws-rank-cell"
                        data-keep={keeperIds.has(item.id) ? '1' : '0'}
                        title={`${item.file.name} · ${item.width}×${item.height}`}
                      >
                        <img src={item.url} alt={item.file.name} loading="lazy" />
                        <span className="ws-frame-score">{item.sharpness.toFixed(1)}</span>
                        <span className="ws-frame-idx">#{i + 1}</span>
                        <span className="ws-frame-ts ws-rank-name">{item.file.name}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>

            <div className="ws-col">
              <div className="ws-panel ws-panel-settings">
                <div className="ws-panel-head">
                  <span className="ws-panel-t">Keep</span>
                  <span className="ws-pane-spacer" />
                  <span className="mono">
                    {keepers.length} of {items.length}
                  </span>
                </div>
                <div className="ws-panel-body ws-settings">
                  <label className="ws-lbl">
                    <span className="ws-lbl-nm">Keep the top</span>
                    <input
                      className="ws-input"
                      type="number"
                      min="1"
                      value={limit}
                      onChange={(e) =>
                        setLimit(Math.max(1, Math.floor(Number(e.target.value)) || 1))
                      }
                    />
                  </label>
                  <label className="ws-lbl">
                    <span className="ws-lbl-nm">Minimum score</span>
                    <input
                      className="ws-input"
                      type="number"
                      min="0"
                      value={minScore}
                      onChange={(e) => setMinScore(Math.max(0, Number(e.target.value) || 0))}
                    />
                  </label>
                  <DownloadButton
                    mode="zip"
                    frames={busy ? [] : downloads}
                    filename="sharpest.zip"
                    noun="image"
                  />
                  <label className="ws-btn ws-rank-add" data-disabled={busy ? '1' : '0'}>
                    {picker}
                    Add more images
                  </label>
                </div>
              </div>

              <div className="ws-panel ws-panel-abouttool">
                <div className="ws-panel-head">
                  <span className="ws-panel-t ws-panel-t-sm">About this tool</span>
                </div>
                <div className="ws-panel-body ws-about-tool">
                  <p>
                    The score is the variance of each image's Laplacian. Crisp
                    edges push it up and blur pulls it down.
                  </p>
                  <p className="ws-muted">
                    Compare images of the same scene and size. Noise and busy
                    textures also raise the score.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default SharpnessScorer;
