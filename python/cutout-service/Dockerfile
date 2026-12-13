FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    MODEL_PATH=/app/model/u2netp.onnx

WORKDIR /app

COPY python/cutout-service/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY python/cutout-service/main.py ./main.py
COPY projects/cutout/model/u2netp.onnx ./model/u2netp.onnx

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
