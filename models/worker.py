"""Local PDF extraction and FAISS operations invoked by the Node model."""
import json
import sys

sys.stdin.reconfigure(encoding="utf-8")
payload = json.load(sys.stdin)
operation = sys.argv[1]

if operation == "pdf":
    import base64
    import io
    from pypdf import PdfReader

    reader = PdfReader(io.BytesIO(base64.b64decode(payload)))
    if reader.is_encrypted or len(reader.pages) > 100:
        raise ValueError("Unsupported PDF")
    result = [page.extract_text() or "" for page in reader.pages]
else:
    import faiss
    import numpy as np

    vectors = np.asarray(payload, dtype="float32")
    faiss.normalize_L2(vectors)
    path = sys.argv[2]

    if operation == "index":
        index = faiss.IndexFlatIP(vectors.shape[1])
        index.add(vectors)
        faiss.write_index(index, path)
        result = index.ntotal
    else:
        index = faiss.read_index(path)
        scores, ids = index.search(vectors, min(5, index.ntotal))
        result = list(zip(ids[0].tolist(), scores[0].tolist()))

print(json.dumps(result))
