from fastapi import FastAPI, UploadFile, Form, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
import uvicorn
import os
import shutil
from generator import generate_splunk_app, guess_timestamp_format
from pydantic import BaseModel

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class GuessRequest(BaseModel):
    text: str

@app.post("/api/guess-format")
async def guess_format(req: GuessRequest):
    regex, fmt = guess_timestamp_format(req.text)
    return {"regex": regex, "format": fmt}

@app.post("/api/generate")
async def generate_app(
    file: UploadFile = File(...),
    appName: str = Form(...),
    index: str = Form(...),
    sourcetype: str = Form(...),
    source: str = Form(...),
    hasHeader: bool = Form(...),
    customRegex: str = Form(None),
    customFormat: str = Form(None),
    timeMultiple: str = Form("1")
):
    # Save the uploaded file temporarily
    upload_dir = "temp_uploads"
    os.makedirs(upload_dir, exist_ok=True)
    file_path = os.path.join(upload_dir, file.filename)
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    # Call generator to build the app and package it
    tgz_path = generate_splunk_app(
        csv_path=file_path,
        app_name=appName,
        index=index,
        sourcetype=sourcetype,
        source=source,
        has_header=hasHeader,
        custom_regex=customRegex,
        custom_format=customFormat,
        time_multiple=timeMultiple
    )
    
    # Return the file as a downloadable response
    return FileResponse(
        path=tgz_path,
        filename=os.path.basename(tgz_path),
        media_type='application/gzip'
    )

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
