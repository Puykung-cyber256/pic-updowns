"""
DriveHub AI Service (แยกจากแอปหลัก — ยังไม่ใช้งานในตอนนี้)

เตรียมไว้สำหรับงาน AI ในอนาคต เช่น auto-tag รูป และ OCR ใบเสร็จ/เอกสาร
ตอนนี้ endpoint เป็น "stub" คืนค่าว่าง ไว้ให้เสียบโมเดลจริงภายหลัง

รันในเครื่อง:
    python -m venv .venv
    .venv\\Scripts\\activate            # Windows  (mac/linux: source .venv/bin/activate)
    pip install -r requirements.txt
    uvicorn main:app --reload --port 8000
"""
import os
from typing import Optional, List

from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException, Depends
from pydantic import BaseModel

load_dotenv()

AI_SHARED_SECRET = os.environ.get("AI_SHARED_SECRET", "")

app = FastAPI(title="DriveHub AI Service", version="0.1.0")


def require_key(x_ai_key: Optional[str] = Header(default=None)) -> None:
    """ให้เฉพาะแอปหลัก (Next.js) ที่มี secret เดียวกันเรียกได้"""
    if not AI_SHARED_SECRET:
        raise HTTPException(status_code=503, detail="ยังไม่ได้ตั้งค่า AI_SHARED_SECRET")
    if x_ai_key != AI_SHARED_SECRET:
        raise HTTPException(status_code=401, detail="unauthorized")


class ImageInput(BaseModel):
    # ส่งมาได้อย่างใดอย่างหนึ่ง
    file_id: Optional[str] = None       # Google Drive file id
    image_url: Optional[str] = None     # ลิงก์รูป
    image_base64: Optional[str] = None  # ข้อมูลรูปแบบ base64


class TagResult(BaseModel):
    tags: List[str]
    note: str


class OcrResult(BaseModel):
    text: str
    note: str


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "drivehub-ai",
        "configured": bool(AI_SHARED_SECRET),
    }


@app.post("/ai/tag", response_model=TagResult, dependencies=[Depends(require_key)])
def tag_image(body: ImageInput):
    """
    อนาคต: วิเคราะห์รูปแล้วคืน tag อัตโนมัติ
    ต่อโมเดลจริงได้หลายทาง เช่น
      - transformers (เช่น CLIP / BLIP) รันในเครื่อง
      - Google Cloud Vision API
      - โมเดล image-captioning อื่น ๆ
    """
    # TODO: เสียบโมเดลจริงตรงนี้ แล้ว return tags ที่ได้
    return TagResult(tags=[], note="stub — ยังไม่ได้ต่อโมเดล AI จริง")


@app.post("/ai/ocr", response_model=OcrResult, dependencies=[Depends(require_key)])
def ocr_image(body: ImageInput):
    """
    อนาคต: อ่านข้อความในรูป (เช่น ใบเสร็จ/เอกสาร)
    ต่อ OCR จริงได้ เช่น pytesseract, easyocr หรือ Google Vision
    """
    # TODO: เสียบ OCR จริงตรงนี้ แล้ว return ข้อความที่อ่านได้
    return OcrResult(text="", note="stub — ยังไม่ได้ต่อ OCR จริง")
