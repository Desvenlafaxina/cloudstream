# Roku service layer

This folder contains the platform boundary for the Roku port.

- `ProviderRegistry`: aggregates only providers explicitly compiled for Roku.
- `AppRepository`: favorites, preferences and watch-progress contract.
- `KeyValueStorage`: adapter seam for Roku persistent storage.

No Android plugin archive is loaded or executed. CloudStream Android extensions depend on Android/Dalvik APIs and must be ported individually. Do not point the app at unauthorized stream indexes or bundle copyrighted media.
