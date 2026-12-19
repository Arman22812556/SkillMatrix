FROM node:24-bookworm-slim AS ui
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts
COPY main.tsx index.html *.css tsconfig.json ./
RUN npm run build
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY *.py ./

COPY --from=ui /app/dist dist
CMD ["sh","-c","exec uvicorn server:app --host 0.0.0.0 --port 8765 --no-access-log"]

