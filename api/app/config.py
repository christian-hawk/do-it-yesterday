from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    API_NAME: str = "World"

    # class Config:
    #     env_file = ".env"

settings = Settings()
