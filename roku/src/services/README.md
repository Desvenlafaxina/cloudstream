# Roku service layer

- `ProviderRegistry`: aggregates only providers explicitly compiled for Roku.
- `HttpJsonProvider`: adapter for a configured, authorized JSON API using the documented response contract in `provider-config.example.json`.
- `PlaybackSession`: shared playback state machine for loading, playing, paused, finished and error states.
- `AppRepository`: favorites, preferences and watch-progress contract.
- `KeyValueStorage`: adapter seam for Roku persistent storage.

The HTTP JSON adapter does not scrape arbitrary sites or load Android extension archives. It requires a provider endpoint and permission to access it. Android `.cs3`/DEX plugins are not executable on Roku and must be individually ported.
