import { useState } from 'react';
import './App.css';

function App() {
  const [locationQuery, setLocationQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [weatherData, setWeatherData] = useState(null);
  const [aiPrediction, setAiPrediction] = useState('');

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!locationQuery.trim()) return;

    setLoading(true);
    setError(null);
    setWeatherData(null);
    setAiPrediction('');

    try {
      // 1. Geocoding
      const geoRes = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(locationQuery)}&format=json&limit=1`);
      const geoData = await geoRes.json();

      if (!geoData || geoData.length === 0) {
        throw new Error('Location not found. Please try a different search.');
      }

      const locationInfo = geoData[0];
      const displayNameParts = locationInfo.display_name.split(',');
      const locationName = displayNameParts.length > 1 
        ? `${displayNameParts[0].trim()}, ${displayNameParts[1].trim()}` 
        : locationInfo.name || locationQuery;

      const location = {
        latitude: locationInfo.lat,
        longitude: locationInfo.lon,
        name: locationName,
        country: displayNameParts.length > 2 ? displayNameParts[displayNameParts.length - 1].trim() : ''
      };

      // 2. Weather Fetch
      const weatherRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`);
      const weatherJson = await weatherRes.json();

      setWeatherData({
        location: `${location.name}, ${location.country}`,
        current: weatherJson.current,
        daily: weatherJson.daily,
      });

      // 3. Gemini AI Prediction
      await generateAIPrediction(location.name, weatherJson);

    } catch (err) {
      console.error(err);
      setError(err.message || 'An error occurred while fetching weather data.');
    } finally {
      setLoading(false);
    }
  };

  const generateAIPrediction = async (locationName, weather) => {
    const apiKey = "AQ.Ab8RN6LGpPgPt-6-o4HdoKThb-cMaMGdUgc6jGMtT4SOsfFfCA";
    
    if (!apiKey) {
      throw new Error("Gemini API key is missing. Please check your .env file.");
    }

    const prompt = `
You are an expert, friendly meteorologist and lifestyle advisor. 
I have the following weather data for ${locationName}:
- Current Temperature: ${weather.current.temperature_2m}°C
- Wind Speed: ${weather.current.wind_speed_10m} km/h
- Humidity: ${weather.current.relative_humidity_2m}%
- Today's Max Temp: ${weather.daily.temperature_2m_max[0]}°C
- Today's Min Temp: ${weather.daily.temperature_2m_min[0]}°C

Please provide:
1. A brief, engaging overview of the current weather.
2. A practical recommendation on what to wear.
3. Any activities that would be great (or terrible) to do outside today.

Format your response nicely with short paragraphs. Do not use markdown headers, just plain text with line breaks, or simple bullet points. Keep it engaging and helpful!
    `;

    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{
            parts: [{ text: prompt }]
          }]
        })
      });

      const data = await response.json();
      
      if (data.error) {
         throw new Error(data.error.message || "Failed to generate AI prediction");
      }

      if (data.candidates && data.candidates[0].content.parts[0].text) {
        setAiPrediction(data.candidates[0].content.parts[0].text);
      } else {
        setAiPrediction("Could not generate AI prediction at this time.");
      }
    } catch (err) {
      console.error("Gemini Error:", err);
      setAiPrediction("Error generating AI analysis: " + err.message);
    }
  };

  return (
    <div className="app-container">
      <div className="glass-panel">
        <header>
          <h1>AI Weather Predictor</h1>
          <p className="subtitle">Discover real-time conditions with smart insights</p>
        </header>

        <form onSubmit={handleSearch} className="search-form">
          <input
            type="text"
            value={locationQuery}
            onChange={(e) => setLocationQuery(e.target.value)}
            placeholder="Enter a city..."
            className="search-input"
          />
          <button type="submit" className="search-button" disabled={loading}>
            {loading ? 'Searching...' : 'Predict'}
          </button>
        </form>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        {weatherData && (
          <div className="weather-dashboard fade-in">
            <div className="weather-header">
              <h2>{weatherData.location}</h2>
              <div className="current-temp">
                <span className="temp-value">{weatherData.current.temperature_2m}</span>
                <span className="temp-unit">°C</span>
              </div>
            </div>
            
            <div className="weather-details">
              <div className="detail-item">
                <span className="label">Humidity</span>
                <span className="value">{weatherData.current.relative_humidity_2m}%</span>
              </div>
              <div className="detail-item">
                <span className="label">Wind</span>
                <span className="value">{weatherData.current.wind_speed_10m} km/h</span>
              </div>
              <div className="detail-item">
                <span className="label">High</span>
                <span className="value">{weatherData.daily.temperature_2m_max[0]}°C</span>
              </div>
              <div className="detail-item">
                <span className="label">Low</span>
                <span className="value">{weatherData.daily.temperature_2m_min[0]}°C</span>
              </div>
            </div>

            {aiPrediction && (
              <div className="ai-insight-box">
                <h3><span className="sparkle">✨</span> AI Weather Insights</h3>
                <div className="ai-content">
                  {aiPrediction.split('\n').map((paragraph, idx) => (
                    paragraph.trim() ? <p key={idx}>{paragraph}</p> : null
                  ))}
                </div>
              </div>
            )}
            
            {loading && !aiPrediction && (
              <div className="ai-loading">
                <div className="spinner"></div>
                <p>Generating AI insights...</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
