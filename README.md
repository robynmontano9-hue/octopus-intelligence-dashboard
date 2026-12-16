# Octopus Intelligence: AI-Powered Communications & GEO Dashboard

An independent, external proof-of-concept communications intelligence and Generative Engine Optimisation (GEO) web application built for Octopus Energy UK's PR, communications, and marketing teams. **This is not an official Octopus Energy product.**

## Features

1. **Overview & Live Media Intelligence**
   - Ingests real public RSS and Atom feeds from Ofgem (GOV.UK), DESNZ (GOV.UK), The Guardian Energy, BBC Business (energy-filtered), Energy Live News, and targeted UK Google News queries.
   - Deduplicates same-story articles using canonical URL matching and normalised headline token Jaccard similarity.
   - Separates direct Octopus Energy mentions, competitor coverage, and wider sector/policy PR opportunities.
   - Stores all results in a local SQLite database (`data/octopus-intelligence.sqlite`) with automatic daily refresh and manual refresh trigger.

2. **Interactive UK Regional Intelligence Map**
   - Uses Leaflet with genuine **ONS ITL1 UK GeoJSON boundaries** covering all 12 official UK regions (London, North West, North East, Yorkshire & Humber, East Midlands, West Midlands, East of England, South East, South West, Scotland, Wales, and Northern Ireland).
   - Switchable colour-coded overlays for **PR Opportunity Score**, **Media Sentiment**, and **Coverage Volume**.
   - Click any region to inspect live local news, Octopus vs. competitor mentions, emerging consumer concerns, affordability discussions, renewable developments, council/government policies, target regional media desks, and recommended PR angles.

3. **Generative Engine Optimisation (GEO) Analytics & Public Citation Audit**
   - Zero-fabrication guarantee: third-party AI platforms (Google Gemini, OpenAI ChatGPT, Anthropic Claude, Perplexity Sonar) only run when authorised API keys are configured securely on the backend (never exposed in frontend JS).
   - Runs a **100% live, zero-key Public Authority & Citation Audit** against the Wikipedia MediaWiki API and GOV.UK Search API across Octopus Energy and major UK competitors.
   - Includes an optional, explicitly watermarked **Illustrative Benchmark Mode** segregated strictly from verified live API runs.

4. **Competitor Intelligence**
   - Compares Octopus Energy against British Gas, OVO Energy, EDF, E.ON Next, ScottishPower, and other UK suppliers with a transparent, documented scoring methodology.

5. **AI-Powered Campaign Opportunity Engine**
   - Transforms verified live regional news and GEO content gaps into structured 12-field campaign briefs, visually separating verified live source articles from AI-generated strategic recommendations.

6. **AI Communications Strategy Assistant**
   - Answers strategic PR and GEO questions grounded in retrieved SQLite records, citing clickable sources and transparently disclosing data scope and uncertainty.

## Running Locally

```bash
npm install
npm run build
npm start
```

Open `http://localhost:3001`. Optional API keys (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `PERPLEXITY_API_KEY`) can be set as environment variables or saved securely via the in-app **AI API Settings** modal.
