import os
import sys

# Ensure api directory is in python search path
sys.path.insert(0, os.path.dirname(__file__))

from main import app

# Export app for Vercel Serverless
__all__ = ["app"]
