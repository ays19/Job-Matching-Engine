import asyncio
import re
from pathlib import Path
from pypdf import PdfReader
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def sanitize_text(text: str) -> str:
    """Removes control characters and normalizes whitespace."""
    # Remove control characters except newline and tab
    text = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]', '', text)
    # Normalize excessive whitespaces
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def extract_text_from_pdf_sync(filepath: str | Path) -> str:
    """Synchronous function to extract text from a PDF."""
    try:
        reader = PdfReader(str(filepath))
        text = ""
        for page in reader.pages:
            extracted = page.extract_text()
            if extracted:
                text += extracted
        return sanitize_text(text)
    except Exception as e:
        logger.error(f"Failed to read PDF {filepath}: {e}")
        return ""

async def extract_text_from_pdf(filepath: str | Path) -> str:
    """Asynchronous wrapper for PDF text extraction."""
    # Run the blocking PDF extraction in a separate thread
    loop = asyncio.get_running_loop()
    text = await loop.run_in_executor(None, extract_text_from_pdf_sync, filepath)
    return text

async def extract_all_resumes(directory: str | Path) -> dict[str, str]:
    """Extracts text from all PDFs in a directory concurrently."""
    directory = Path(directory)
    pdf_files = list(directory.glob("*.pdf"))
    
    tasks = {
        pdf.stem: extract_text_from_pdf(pdf)
        for pdf in pdf_files
    }
    
    # Process all PDFs concurrently
    results = await asyncio.gather(*tasks.values())
    
    return dict(zip(tasks.keys(), results))

if __name__ == "__main__":
    # Simple test
    async def test():
        base_dir = Path(__file__).parent.parent / "data" / "resumes"
        if base_dir.exists():
            resumes = await extract_all_resumes(base_dir)
            for name, content in resumes.items():
                print(f"--- {name} ---")
                print(content[:200] + "...\n")
    
    asyncio.run(test())
