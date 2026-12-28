# Superseded run

`2026-12-28T021547` scored 9 of 9. Its summary names commit `d7db434`, but the containers ran an
image built a few minutes earlier, because Compose kept a separate image per project and did not
rebuild it. The older code differs only in that it does not record rejected reports. The nine
attempts were repeated with the right image. Both sets are kept, so nothing was picked by result.
