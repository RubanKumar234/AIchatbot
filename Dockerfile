FROM node:24-bookworm-slim

WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3-venv libgomp1 ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && python3 -m venv .venv \
    && .venv/bin/pip install --no-cache-dir faiss-cpu==1.16.1 pypdf==7.4.2 numpy==2.2.6

COPY package.json server.js ./
COPY controllers/ controllers/
COPY models/ models/
COPY views/ views/

ENV DOCUMIND_CLOUD=1 PORT=10000 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
USER node
EXPOSE 10000
CMD ["node", "--max-old-space-size=160", "server.js"]
