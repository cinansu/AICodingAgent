import os
from dotenv import load_dotenv

load_dotenv()

class Settings:
    API_KEY: str = os.getenv("DEEPSEEK_API_KEY", "")
    API_BASE_URL: str = "https://api.deepseek.com/v1"
    MODEL_NAME: str = "deepseek-chat"
    MAX_TOKENS: int = 4000
    TEMPERATURE: float = 0.7
    
    OUTPUT_DIR: str = os.path.join(os.path.dirname(__file__), "..", "output")
    TEMP_DIR: str = os.path.join(os.path.dirname(__file__), "..", "temp")
    
    PORT: int = int(os.getenv("PORT", 8000))
    HOST: str = os.getenv("HOST", "0.0.0.0")

settings = Settings()
