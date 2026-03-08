from models.schemas import Parameter

def check_abnormality(param: Parameter) -> bool:
    """
    Checks if a parameter value is outside its reference range.
    Returns True if abnormal, False if normal.
    """
    if param.ref_min is not None and param.value < param.ref_min:
        return True
    if param.ref_max is not None and param.value > param.ref_max:
        return True
    return False

def generate_insights(reports: list) -> list:
    """
    Rule-based engine to generate Health Insights (Feature 3.5).
    Example rules:
      - 3 consecutive high fasting sugars -> Insulin Resistance Alert
      - Trending up TSH -> Hypothyroidism risk
    Returns list of insight dictionaries.
    """
    # Dummy implementation for UI structure
    return [
        {
            "title": "Insulin Resistance Pattern",
            "description": "Fasting Sugar elevated in recent reports.",
            "severity": "red"
        }
    ]
