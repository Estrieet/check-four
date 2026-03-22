# NEXUS — Neural EXtensible Unified Scripting Language
# Designed exclusively for J.A.R.V.I.S v6

## Philosophy
NEXUS is a declarative-reactive scripting language that compiles to JavaScript.
It treats AI state, memory, and intent as first-class citizens.
Every NEXUS expression is reactive — it automatically re-evaluates when
its dependencies change, making it perfect for a live AI dashboard.

## Syntax Overview

### Module Declaration
  @module WeatherCore extends JarvisSystem {
    @state city: String = "New York"
    @state temp: Number = 0
    @reactive forecast: Array<Day>
  }

### Reactive Signals
  signal temperature changes -> notify(ui.tempDisplay)
  signal intent == "weather" -> open(panel.weather)

### Intent Handlers
  on intent("weather") with city {
    fetch weather for city
    update state.temp
    speak "Fetching weather for {city}"
  }

### Memory Queries
  recall last 5 turns where intent == "weather"
  remember { city, temp } as "last_weather"
  forget older_than 7 days

### Emotion Expressions
  sense emotion from userText {
    if joy   -> respond.warm()
    if anger -> respond.empathetic().precise()
    if fear  -> respond.urgent().concise()
  }

### Neural Pipelines
  pipeline WeatherPipeline {
    input: String (city name)
    step geocode  -> GeoAPI
    step forecast -> OpenMeteoAPI
    step analyse  -> WeatherAI
    step render   -> WeatherPanel
    output: WeatherData
  }

### Subsystem Declaration
  subsystem ThreatDetector {
    @poll every 10s
    @threshold cpu > 90 -> alert("HIGH", "CPU critical")
    @threshold mem > 85 -> alert("MED", "Memory pressure")
  }

### Personality Modifiers
  when user.emotion.valence < -0.5 {
    tone = empathetic
    speed = slower
    response.prefix = "I understand — "
  }

## Compilation
NEXUS files (.nxs) are compiled by nexus/compiler.js to browser JS.
The compiler is itself written in NEXUS-compatible JS.
