# Musicsixdegrees

Musicsixdegrees is a web application that visualizes the pathways of the global music network, finding connections between musical artists using the "six degrees of separation" theory.

## Features

- **Bidirectional BFS Engine**: Efficiently computes the shortest collaborative path between any two artists.
- **Interactive 3D Visualizer**: Uses `react-force-graph-3d` to display the music relationship graph in three dimensions.
- **MusicBrainz Dataset**: Fueled by a comprehensive relational dataset of artists, recordings, releases, and direct collaborations.

## Tech Stack

- **Framework**: Next.js
- **Styling**: Tailwind CSS
- **Database ORM**: Prisma & ZenStack
- **Visualization**: React Force Graph 3D / Three.js

## Getting Started

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Run the development server**:
   ```bash
   npm run dev
   ```

3. Open [http://localhost:3000](http://localhost:3000) in your browser.
