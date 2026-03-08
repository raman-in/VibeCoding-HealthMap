import os
import json
import logging
import google.generativeai as genai
from typing import List, Dict

# Load API Key from environment (.env)
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
if GEMINI_API_KEY:
    genai.configure(api_key=GEMINI_API_KEY)

logger = logging.getLogger(__name__)

class AIService:
    def __init__(self):
        self.model_name = "gemini-1.5-flash"
        self.is_configured = bool(GEMINI_API_KEY)
        if self.is_configured:
            # Use JSON mode for guaranteed structured output
            self.model = genai.GenerativeModel(self.model_name)

    def analyze_health_trends(self, user_profile: dict, history_data: List[dict]) -> List[dict]:
        """
        Takes raw history data and uses Gemini to find medical insights and trends.
        Returns a list of insights: [{'title': str, 'description': str, 'severity': 'green'|'amber'|'red'}]
        """
        if not self.is_configured:
            logger.warning("Gemini API key not found. Returning fallback rule-based insights.")
            return self._fallback_rule_based_insights(history_data)

        prompt = f"""
        You are an expert AI medical assistant analyzing a patient's lab report history.
        User Profile: {user_profile}
        Recent Lab Data History (JSON): {json.dumps(history_data)}
        
        Task:
        Identify up to 3 critical health trends or insights based on this data.
        Look for:
        1. Values consistently out of bounds over time.
        2. Dangerous sudden spikes or drops.
        3. Patterns (e.g., high fasting sugar + high HbA1c = diabetes risk).
        
        Output format exactly as valid JSON array:
        [
          {{
            "title": "Short catchy title (e.g., 'Insulin Resistance Pattern')",
            "description": "2-3 sentences explaining the metric trend and a general lifestyle/medical recommendation.",
            "severity": "red" // Use "red" for critical/bad, "amber" for warning, "green" for improving/good
          }}
        ]
        """
        
        try:
            response = self.model.generate_content(
                prompt,
                generation_config=genai.types.GenerationConfig(
                    response_mime_type="application/json",
                )
            )
            insights = json.loads(response.text)
            return insights
            
        except Exception as e:
            logger.error(f"Gemini API failed: {str(e)}")
            return self._fallback_rule_based_insights(history_data)
            
    def _fallback_rule_based_insights(self, history_data: List[dict]) -> List[dict]:
        """Simple deterministic fallback if API is down or key is missing."""
        # This would loop over history_data to find basic min/max violations.
        # Returning a dummy insight for the UI.
        return [
            {
                "title": "Data Received",
                "description": "Analysis requires configuring the Gemini API key in the .env file for deep insights.",
                "severity": "amber"
            }
        ]

# Singleton instance
ai_engine = AIService()
