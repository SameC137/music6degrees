# Methodology: How We Connect the Dots

Exploring the hidden pathways of the global music network.

## Six Degrees of Separation

Inspired by Frigyes Karinthy's concept, our platform applies the "six degrees of separation" theory to the world of music. We believe that any two musical entities in the world—from underground jazz drummers to pop icons—are connected by a chain of no more than six intermediaries.

## The Dataset

Our system is powered by a massive graph derived from **MusicBrainz**, the open music encyclopedia.

- **3.4M+** Artists
- **12M+** Recordings
- **25M+** Relationships

## Bidirectional BFS

Finding the shortest path in a graph of this scale requires extreme efficiency. Our engine employs a **Bidirectional Breadth-First Search (BFS)**.

- We initiate two simultaneous searches: one starting from the **Source** and another from the **Target**.
- By expanding two search frontiers, we significantly reduce the number of nodes visited compared to a traditional unidirectional search.
- When the two frontiers meet, the shortest path is reconstructed and delivered.

## Connectivity Logic

Connections are defined by shared credits on recordings, releases, or direct relationships defined in the database. This includes musicians in the same band and other collaborative efforts.
