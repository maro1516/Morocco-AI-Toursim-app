import os
import google.generativeai as genai

# Central mapping for all AI features matching the frontend design pattern
AI_MODELS = {
    'spending_analysis': 'gemini-3.1-pro-preview',
    'receipt_parser': 'gemini-2.5-flash-image',
    'route_optimizer': 'gemini-3.5-flash',
    'city_insights': 'gemini-3.5-flash',
    'city_places': 'gemini-3.5-flash',
    'city_details': 'gemini-3.5-flash',
    'city_search': 'gemini-3.5-flash',
}

def get_model_for_usage(usage: str) -> str:
    """
    Retrieve the configured model name for a specific usage type.
    Allows overriding via environment variables (e.g., AI_MODEL_SPENDING_ANALYSIS=...).
    """
    env_override = os.getenv(f"AI_MODEL_{usage.upper()}")
    if env_override:
        return env_override
    return AI_MODELS.get(usage, 'gemini-3.5-flash')

def get_generative_model(usage: str, **kwargs) -> genai.GenerativeModel:
    """
    Instantiate and return a configured genai.GenerativeModel instance for the usage type.
    """
    model_name = get_model_for_usage(usage)
    return genai.GenerativeModel(model_name, **kwargs)
