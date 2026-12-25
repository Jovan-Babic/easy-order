# Otvorene stavke (gde smo stali)

Datum: 2026-12-25. Spisak onoga što je odloženo, da se lako nastavi. Detalji su u planovima i u CLAUDE.md.

## SEF e-fakture (spojeno: S1, S2, S3, Integracije)
- **Čeka demo SEF ključ** za proveru na pravom SEF-u (`demoefaktura.mfin.gov.rs`). Ključ pravi administrator firme na SEF portalu. Na backendu treba `INTEGRATION_SECRET`.
- **Nepotvrđeno prema pravom SEF-u:** koji ID SEF očekuje za status i otkazivanje (koristimo `SalesInvoiceId`), pravilo datuma izdavanja (uvek današnji), format tekućeg računa, da li `executeValidation=true` samo proverava, ponovno izdavanje sa istim brojem posle otkazivanja, registrovanost kupca na SEF-u (provera nije napravljena).
- **Nije urađeno:** automatsko osvežavanje statusa preko cron-a (`sales-invoice/changes`), upozorenja pred rok PDV-a, avansne fakture i PDV izuzeća (samo kategorija S 10/20 %).
- Plan: `claude/plan-sef-erp` (`PLAN_SEF_MODUL.md`, `PLAN_SEF_I_ERP.md`), nije spojen u `main`.

## Fakture i otpremnice (vidi `PLAN_FAKTURE.md`)
- **Čeka knjigovođu:** provera obrazaca i pravila za storno.
- **Nije urađeno:** zbirna i avansna faktura, adresa isporuke na kupcu, dugme za vraćanje poslate porudžbine na pakovanje.

## Integracije (ERP)
- Stranica Integracije ima tab po integraciji, trenutno samo SEF. Izvoz za ERP (univerzalni izvoz, zatim konektori) nije počet. Istraživanje je u `PLAN_SEF_I_ERP.md`.

## Cenovnik
- Radi: cena dodatnog naloga po ulozi i cena modula, jedna za sve klijente. **Posle deploy-a proveriti Cenovnik** (cene naloga su prepisane iz paketa ako su se slagale, inače podrazumevane 1000 / 1500 / 2000).

## Obilasci (V1 i rute spojeni)
- Vidi `PLAN_OBILASCI.md`, poglavlje 10: Excel kolone, mesečni pregled, V2 (lokacija, novi APK), pilot klijent.

## Ostalo
- Dostava i grupisanje po zonama (van obima za sada).
- E-otpremnice (poseban modul, kasnije; plan u `PLAN_SEF_I_ERP.md`).
- Rad bez signala u mobilnoj aplikaciji (red za slanje van mreže) nije napravljen.
- **Zavisnosti mobilne aplikacije**: ciljano ažurirani paketi koji ne diraju nativni deo (`npm update` za shell-quote, image-size, node-forge, undici i druge; otisak je ostao isti, pa ide kroz OTA). Preostalo (`npm audit`: 7 visokih, bez kritičnih) traži prelazak sa Expo SDK 54 na noviji SDK ili nema ispravku (markdown-it / linkify-it). To je poseban posao: `npx expo install --fix` na računaru koji može da napravi i isproba APK, pa novo izdanje. Sam `npm audit fix` NE koristiti: uvlači expo-router 58 u stablo SDK-a 54 i pravi duple nativne module.
