#!/bin/bash
# Setup script to create test project and verify backend works

set -e  # Exit on error

echo "================================================"
echo "Web Activity Browser - Backend Setup & Test"
echo "================================================"
echo ""

# Check if virtual environment exists
if [ ! -d "venv" ]; then
    echo "❌ Virtual environment not found."
    echo "   Please run: python -m venv venv"
    echo "   Then activate it and run this script again."
    exit 1
fi

# Check if activated
if [ -z "$VIRTUAL_ENV" ]; then
    echo "❌ Virtual environment not activated."
    echo "   Please run: source venv/bin/activate"
    echo "   Then run this script again."
    exit 1
fi

echo "✅ Virtual environment active: $VIRTUAL_ENV"
echo ""

# Install dependencies
echo "📦 Installing dependencies..."
pip install -q -r requirements.txt
echo "✅ Dependencies installed"
echo ""

# Create test project
echo "🔧 Creating test Brightway project..."
python tests/fixtures/create_test_project.py
echo ""

# Verify test project
echo "🔍 Verifying test project..."
python tests/fixtures/create_test_project.py --verify
echo ""

echo "================================================"
echo "✅ Setup complete!"
echo "================================================"
echo ""
echo "Next steps:"
echo "1. Start the server:"
echo "   python app/main.py"
echo ""
echo "2. Open http://localhost:8000/docs for API documentation"
echo ""
echo "3. Test endpoints:"
echo "   curl http://localhost:8000/health"
echo "   curl http://localhost:8000/api/v1/projects/"
echo ""
