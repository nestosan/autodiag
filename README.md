# AutoDiag

Diagnosi auto **in sola lettura** dal telefono, con un adattatore OBD-II Bluetooth LE (ELM327).

- Codici di errore del motore spiegati in italiano, spia motore, test di autodiagnosi, fermo immagine
- Scansione delle centraline (UDS / KWP2000 su CAN 11 e 29 bit): ABS, airbag, carrozzeria, telecamera…
- Dati dal vivo, test batteria e avviamento, report da copiare
- Demo con auto simulata

**Come aprirla:** iPhone → app gratuita *Bluefy* (Safari non supporta il Bluetooth). Android → Chrome.

L'app non invia mai comandi di scrittura o cancellazione: c'è un filtro che li blocca (`js/elm.js`).
