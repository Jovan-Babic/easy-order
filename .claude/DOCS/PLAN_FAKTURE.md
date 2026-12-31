# Fakture, otpremnice i narudžbenice

Datum: 2026-12-25. Stanje: urađeno (osnovni paket, svi klijenti). Kod: `backend/documents.py`, kraj `backend/server.py`, testovi `backend/tests/test_invoices.py`.

## Odluke
1. Fakture i otpremnice su u osnovnom paketu. SEF ostaje modul koji se plaća.
2. Komercijalista pravi narudžbenicu, magacin otpremnicu, administrator fakturu. Sa modulom Magacin faktura nastaje sama pri slanju, po spakovanim količinama. Bez njega je administrator izdaje dugmetom iz nove porudžbine. Komercijalista fakturu samo vidi i šalje.
3. Jedna faktura po porudžbini. Zbirna faktura kasnije.
4. eOtpremnice su preskočene.

## Pravila
- Izdata faktura je snimak: firma, kupac, stavke, iznosi i datumi se posle ne menjaju. Logo se uzima trenutni.
- Greška se ispravlja storniranjem (razlog je obavezan). Broj stornirane fakture se ne koristi ponovo, a nova faktura dobija novi broj. **Promena u odnosu na ranije:** kad se poslata porudžbina vrati, stara faktura se stornira i novo slanje dobija nov broj (ranije je broj ostajao isti).
- Pogrešno poslata količina: administrator na stranici Narudžbine klikne „Vrati na pakovanje“ (razlog je obavezan), ispravi količine i ponovo pošalje.
- Porudžbina sa izdatom fakturom ne može da se izmeni, obriše niti otkaže.
- Faktura bez obaveznog podatka može da se izda uz potvrdu, a „Dopuni“ kasnije upisuje samo ono što nedostaje.
- Firma van PDV-a (`clients.vat_payer` = Ne): bez PDV-a, uz napomenu na fakturi.
- E-faktura prihvaćena na SEF-u je original: štampana faktura preuzima njene datume, a storno na SEF-u stornira i nju.

## Proveriti sa knjigovođom pre puštanja
Tekstovi zakona nisu bili dostupni iz okruženja u kome je rađeno, pa je sadržaj rađen prema sažecima iz pretrage (Zakon o PDV čl. 42, Zakon o trgovini čl. 29).
- Obrasci sva tri dokumenta i napomena za firmu van PDV-a (čl. 33 Zakona o PDV).
- Da li je za storno potreban poseban dokument sa svojim brojem i kako utiču izmene Zakona o PDV od 1.4.2026 („dokument o smanjenju“). Sada stornirana faktura nosi oznaku „STORNIRANO“, datum i razlog.
- Kada kupac nije u sistemu PDV-a a firma jeste: da li je štampana faktura dovoljna.

## Nije urađeno
- Zbirna faktura za više porudžbina, avansna faktura, knjižno odobrenje.
- Adresa isporuke na kartici kupca (sada se upisuje po otpremnici).
- eOtpremnice.

## Dopuna: brojevi po godini i izgled dokumenata

- Broj fakture je `OZNAKA/0001/2027`, broj otpremnice `OTP/0001/2027`. Niz je jedan po firmi i godini (po beogradskom datumu izdavanja) i 1. januara počinje od 1. Ranije izdati brojevi (`OZNAKA/0001`, `OTP-0001`) se ne menjaju, a niz godine u kojoj su izdati se nastavlja.
- Narudžbenica: samo artikli i količine. Otpremnica: isporučilac / primalac / mesto isporuke u okvirima, barkod broja, EAN kod, količina i broj pakovanja. Faktura: cene, rabat, osnovica i PDV, bez barkoda.
- Boje su iz aplikacije (zelena), logo firme je gore levo. Kasnije po potrebi: boja po firmi (promenljive `--brand`, `--light`, `--line` u `documents.py`).
