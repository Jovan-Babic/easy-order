# Komercijalista koji radi za više firmi

Jedan nalog komercijaliste (uloga `operator`) može da radi za više klijenata (firmi). Ostale uloge su uvek vezane za jednu firmu.

## Dogovorena pravila

- Deli se samo komercijalista; nalog je komercijalista u svakoj firmi (nikad admin u jednoj, magacin u drugoj).
- Kada admin doda korisnika čiji email već postoji kao komercijalista druge firme, postojeći nalog se automatski dodaje njegovoj firmi (bez pristanka); komercijalista dobija email „dodati ste za firmu X“. Lozinka se ne menja i ne šalje.
- Posle prijave komercijalista sa više firmi bira firmu na posebnom ekranu (`app/choose-client.tsx`): pita se pri svakom pokretanju, sa opcijom „Zapamti do kraja dana“. Sa jednom firmom ekran se ne prikazuje.
- U katalogu je naziv firme uvek vidljiv (dugme u zaglavlju) - dodir vraća na izbor firme (ako je porudžbina započeta, prvo pita da se odbaci). Prozor potvrde porudžbine prikazuje „Firma: X“.
- Obilasci: komercijalista vidi obilaske svih firmi na jednom mestu (oznaka firme na kartici).
- Admin za deljenog komercijalistu:
  - ne može da menja email, ulogu, telefon ni lozinku (403 „... contact support“ → „Izmena ovih podataka nije moguća. Obratite se podršci“);
  - nigde ne vidi da je komercijalista vezan i za druge firme;
  - može da postavi ime komercijaliste za svoju firmu (ne menja ime naloga);
  - deaktivacija i brisanje važe samo za njegovu firmu (brisanje je 409 ako komercijalista ima porudžbine u toj firmi).
- Superadmin vidi sve firme komercijaliste (kolona na stranici Korisnici); promena uloge deljenog naloga je 409.

## Model podataka

- `users.client_id` = „matična“ firma (ostaje kao do sada).
- `users.memberships = [{client_id, active, name, added_at, added_by}]` postoji samo kada nalog ima 2+ firme. Kada ostane jedna, nalog se vraća u običan (`memberships` se briše, `active` = nalog aktivan I članstvo aktivno).
- `users.last_client_id` = poslednja izabrana firma.

## Izabrana firma

- U JWT tvrdnji `client_id`. `get_authenticated_user` pravi pogled korisnika za tu firmu (`_in_client`), pa sve postojeće provere preko `user.client_id` rade bez izmena; ime za snimke (npr. `created_by_name`) je ime za tu firmu.
- `POST /auth/switch-client {client_id}` → novi token (404 ako nije član, 403 ako je firma zaključana / članstvo neaktivno).
- Prijava bira firmu: tražena → `last_client_id` → prva dostupna (`_pick_client`).
- Zaglavlje `X-Client-Id` menja firmu za jedan zahtev (samo deljeni nalozi, samo aktivno članstvo) - koristi ga zajednička lista obilazaka za „obavljeno“/„preskočeno“.
- `/auth/me` i prijava vraćaju `clients` (`id`, `name`, `available`, `visits_today`) i `client_name`, samo za deljene naloge.
- `GET /visits/my-plan?from&to` (samo komercijalista) spaja plan svih dostupnih firmi sa modulom obilazaka; redovi nose `client_id`/`client_name`.

## Poznata ograničenja

- Kartica Obilasci se prikazuje po modulima trenutno izabrane firme.
- Pretplata/mesta: komercijalista zauzima mesto u svakoj firmi kojoj pripada.

Testovi: `backend/tests/test_shared_rep.py`.
