---
uloga: admin
naslov: Uputstvo za administratora firme
aplikacija: Easy Order portal na računaru (+ Android aplikacija)
verzija: 1.0
---

# Uputstvo za administratora firme

Administrator firme vodi sve oko poslovanja u Easy Order: otvara naloge komercijalistima<!-- modul: warehouse --> i magacionerima<!-- /modul -->, unosi **proizvode** i **kupce**, prati **porudžbine**<!-- modul: reports --> i **izveštaje**<!-- /modul --><!-- modul: focus -->, ističe **robu u fokusu**<!-- /modul --><!-- modul: targets -->, postavlja **ciljeve** komercijalistima<!-- /modul --><!-- modul: visits -->, planira **obilaske radnji**<!-- /modul --><!-- modul: sef -->, izdaje **e-fakture** preko SEF-a<!-- /modul --> i brine o **zaduženjima** za korišćenje sistema.

Većina posla se radi u **portalu na računaru** (prijavite se u pregledaču, link ste dobili emailom). Isti nalog radi i u **Android aplikaciji**, gde možete da pravite porudžbine<!-- modul: warehouse -->, radite u magacinu<!-- /modul --> i menjate proizvode i kupce (odeljak 14).

> **Ukratko – šta radite prvo, a šta svaki dan**
>
> **Podešavanje (jednom):** **Korisnici** (otvorite naloge) → **Proizvodi** (unesite artikle, ili uvezite iz Excela) → **Kupci**.
>
> **Svaki dan:** **Narudžbine** (šta je stiglo i u kom je statusu) i **Kontrolna tabla** (promet).
>
> **Povremeno:** <!-- modul: focus -->**Roba u fokusu**, <!-- /modul --><!-- modul: targets -->**Ciljevi**, <!-- /modul --><!-- modul: reports -->**Izveštaji**, <!-- /modul --><!-- modul: visits -->**Obilasci**, <!-- /modul -->**Zaduženja** (račun za korišćenje sistema).

Na slikama su važni delovi uokvireni narandžastim okvirom, a broj u krugu odgovara broju u tekstu ispod slike.

> **Ovo uputstvo je i u portalu i u aplikaciji.** U portalu je stavka **Uputstvo** u levom meniju, a u aplikaciji ikonica **?** u gornjem delu ekrana. Administrator može da otvori i uputstvo za komercijalistu i za magacin (kartice na vrhu).

> **Uputstvo prati paket vaše firme.** Opisano je samo ono što vaša firma ima: osnova (proizvodi, kupci, porudžbine, zaduženja) i moduli iz paketa ili ugovoreni dodatno. Za novi modul (npr. magacin, izveštaje, SEF e-fakture ili obilaske radnji) obratite se Easy Order podršci.

---

## 1. Prva prijava

Kada vam Easy Order otvori nalog, na email stiže poruka sa linkom ka portalu i aplikaciji, vašim emailom i **privremenom lozinkom**.

![Prijava u portal](slike/admin/01-prijava.png)

1. **Email** – email na koji ste dobili poruku.
2. **Lozinka** – privremena lozinka iz poruke.
3. **Prijava**.
4. **Zaboravljena lozinka?** – unesite email i stiže link za novu lozinku.

Pri prvoj prijavi traži se da privremenu lozinku zamenite svojom.

![Promena lozinke](slike/admin/02-nova-lozinka.png)

1. **Trenutna lozinka** – privremena iz emaila.
2. **Nova lozinka** – najmanje 8 znakova, bar jedno slovo i jedan broj.
3. **Potvrdite lozinku** – ista lozinka još jednom.
4. **Promeni lozinku**.

Kasnije lozinku menjate dugmetom **Promeni lozinku** u levom meniju. U istom meniju su izbor jezika (**SR / EN**) i **Odjavi se**.

> **Portal je za računar.** Na telefonu portal ne radi za vašu ulogu, za rad na telefonu koristite aplikaciju.

---

## 2. Kontrolna tabla

Posle prijave otvara se **Kontrolna tabla** sa pregledom prometa firme. Levo je meni sa svim stranicama.

![Kontrolna tabla](slike/admin/03-kontrolna-tabla.png)

1. **Od datuma / Do datuma** – ograničite pregled na period. Stranica se otvara sa poslednjih 12 meseci; **Svi datumi** prikazuje ceo period, a **Poslednjih 12 meseci** vraća na početni prikaz.
2. **Brojevi na vrhu** – narudžbine, kupci, proizvodi, prihod (sa PDV-om), prosečna porudžbina i aktivni kupci.
3. **Promet kroz vreme** – po mesecima, **neto** (bez PDV-a) i **ukupno sa PDV-om**. Dodir na tačku otvara detalje meseca.
4. **Prodaja artikala** – najprodavaniji artikli (**Top 10** ili **Svi proizvodi**). Dodir na stubić otvara detalje artikla.
5. **Najbolji kupci** – kupci po ukupnom prometu.
6. **Poslednje porudžbine**.

Na vrhu stranice se pojavljuje traka sa obaveštenjem, npr. o novom zaduženju (odeljak 13).

> U promet se ne računaju **otkazane i odbijene** porudžbine, a poslate se računaju po količini koju je magacin stvarno poslao.

---

## 3. Korisnici

Na stranici **Korisnici** otvarate naloge zaposlenima. Administrator firme može da napravi nalog za **komercijalistu**<!-- modul: warehouse --> i **magacionera**<!-- /modul -->.

![Korisnici](slike/admin/04-korisnici.png)

1. **Novi korisnik** – otvara formu za novi nalog.
2. **Spisak** – ime, email, telefon, uloga i status (**Aktivan** ili **Neaktivan**). Nalog zaključan zbog previše pogrešnih lozinki ima oznaku **Zaključan** i dugme **Otključaj**.
3. **Izmeni** – izmena podataka.
4. **Obriši** – brisanje naloga. Vaš nalog ne može da se obriše, a nalog koji ima porudžbine ne može da se obriše – njega **deaktivirajte** (**Izmeni** → **Status**).

### Novi korisnik

![Novi korisnik](slike/admin/05-novi-korisnik.png)

1. **Ime**.
2. **Email** – na njega stiže pozivnica i služi za prijavu.
3. **Telefon** – obavezan (izaberite pozivni broj i upišite broj).
4. **Uloga**: **Komercijalista** pravi porudžbine<!-- modul: warehouse -->, **Magacin** ih obrađuje<!-- /modul -->.
5. Lozinku ne upisujete. Sistem je pravi sam i šalje emailom zajedno sa linkom za aplikaciju. Korisnik pri prvoj prijavi postavlja svoju lozinku.
6. **Kreiraj korisnika**.

Posle kreiranja piše na koji je email poslata pozivnica. Ako slanje emaila ne uspe, na ekranu se prikaže privremena lozinka koju korisniku predate lično.

> **Komercijalista koji već ima nalog.** Ako dodajete komercijalistu čiji email već koristi neka druga firma u Easy Order (radi za više dobavljača), sistem ne pravi novi nalog: komercijalista dobija email da je dodat za vašu firmu i prijavljuje se svojom lozinkom, a u aplikaciji bira za koju firmu radi. Podatke vaše firme vidi samo kad radi za vas. Ime koje ste upisali važi samo kod vas.

> **Ograničenje broja naloga.** Paket određuje koliko naloga svake uloge firma može da ima. Kad je ograničenje dostignuto, novi nalog se ne pravi, a poruka kaže da je dostignut limit. Pregled je u odeljku 4.

### Izmena korisnika

![Izmena korisnika](slike/admin/06-izmena-korisnika.png)

1. **Ime** i telefon.
2. **Pošalji novu privremenu lozinku** – ako korisnik zaboravi lozinku. Sistem pravi novu lozinku i šalje je korisniku emailom (vi je ne birate i ne znate); korisnik mora da je zameni pri sledećoj prijavi i odjavljuje se sa svih uređaja. Ako slanje emaila ne uspe, lozinka se prikaže na ekranu. Svoju lozinku menjate dugmetom **Promeni lozinku** u meniju.
3. **Uloga** – komercijalista<!-- modul: warehouse --> ili magacin<!-- /modul -->. Promena odjavljuje korisnika sa svih uređaja.
4. **Status** – **Neaktivan** nalog ne može da se prijavi, a ostaje sačuvan sa istorijom porudžbina. Koristite ovo kad zaposleni ode.
5. **Sačuvaj izmene**.

Kod komercijaliste koji radi i za druge firme menjate samo **ime** (važi samo u vašoj firmi) i **status** (samo kod vas). Email, telefon, uloga i lozinka pripadaju njegovom nalogu: tada piše „Izmena ovih podataka za ovog komercijalistu trenutno nije moguća. Obratite se podršci.“ Brisanje ga uklanja samo iz vaše firme.

> **Savet:** umesto brisanja, zaposlenom koji je otišao postavite status **Neaktivan**. Njegove porudžbine ostaju u istoriji i izveštajima.

---

## 4. Nalozi i paket

Stranica **Nalozi i paket** pokazuje koliko naloga imate u paketu i koliko je iskorišćeno.

![Nalozi i paket](slike/admin/07-nalozi-i-paket.png)

1. **Tabela po ulozi**: **Iskorišćeno** (koliko naloga već postoji), **U paketu**, **Dodatni** (ugovoreni dodatni nalozi), **Limit** (najviše naloga te uloge) i cena dodatnog naloga na mesec.
2. **Mesečni iznos** – cena paketa plus dodatni nalozi (uz popust ako je ugovoren). Toliko iznosi mesečno zaduženje.

Za dodatne naloge obratite se Easy Order podršci. Dodatni nalozi povećavaju limit odmah, a naplaćuju se sa sledećim zaduženjem.

---

## 5. Proizvodi

Na stranici **Proizvodi** vodite katalog koji komercijalisti vide u aplikaciji. Polje **Pretraga** iznad tabele traži po nazivu, šifri, proizvođaču i barkodu. Kad ima više od 50 proizvoda, ispod tabele su dugmad **Prethodna** i **Sledeća**.

![Proizvodi](slike/admin/09-proizvodi.png)

1. **Uvoz** – unos većeg broja proizvoda iz Excela.
2. **Novi proizvod** – dodavanje jednog proizvoda.
3. **Tabela** – slika, šifra, ime, proizvođač, barkod, cena, popusti, PDV i pakovanje. Tabela je široka, pa se pomera u stranu.
4. **Izmeni** i **Obriši** za svaki proizvod (na desnom kraju reda).

### Novi proizvod

![Forma za proizvod](slike/admin/10-novi-proizvod.png)

1. **Slika** – izaberite sliku sa računara (JPEG, PNG, WEBP ili HEIC do 4 MB) ili nalepite link. Slika se šalje tek kad pritisnete **Kreiraj proizvod**.
2. **Šifra** – šifra artikla u vašoj firmi (slova, cifre i - . / _, najviše 32 znaka). Nije obavezna, ali mora biti jedinstvena; komercijalisti i magacin po njoj pretražuju, a štampa se na fakturi i otpremnici. **Ime** (obavezno) i **Proizvođač**. Komercijalisti po proizvođaču filtriraju katalog.
3. **Cena (bez PDV-a)** (obavezna) i **PDV (%)**: 0, 10 ili 20.
4. **Podrazumevani popust (%)** – popust dobavljača koji se uvek primenjuje na artikal. Izaberite ponuđenu vrednost ili upišite svoju.
5. **Opcije dodatnog popusta (%)** – od 0 do 15%. Komercijalista bira jednu od izabranih vrednosti kad pravi porudžbinu. Ako izaberete samo 0%, dodatnog popusta nema.
6. **Jedinica mere** – komad, kilogram, litar, metar… Cena je po izabranoj jedinici (npr. 1190 din po kg), a količine u porudžbini se upisuju u njoj. Posle prve zalihe ili porudžbine jedinica može da se promeni samo u jedinicu iste vrste (npr. metar u centimetar).
7. **Komada u pakovanju**, **Barkod** (jednog komada), **Barkod kutije** i **Kutija po transportu**. Pakovanja i barkod kutije postoje samo za artikle koji se broje u komadima. Barkod kutije traži da je upisano **Komada u pakovanju**. Barkod mora da bude jedinstven u firmi (slova, cifre i crtica).
8. **Aktivan (vidljiv komercijalistima)** – neaktivan artikal komercijalisti ne vide i ne mogu da ga poruče.
<!-- modul: expiry -->
9. **Prati rok trajanja** – stanje se vodi po serijama sa datumom isteka (vidi uputstvo za magacin).
<!-- /modul -->
10. **Kreiraj proizvod**.

> **Cene.** Promena cene ili popusta važi za nove porudžbine. Već poslate porudžbine ostaju sa cenom po kojoj su napravljene.

> **Artikal koji je dodao magacioner** ima cenu 0 i neaktivan je. Dopunite cenu i PDV i označite ga kao **Aktivan** da bi ga komercijalisti videli.

**Izmena** otvara istu formu sa popunjenim podacima (**Sačuvaj izmene**). **Obriši** briše proizvod iz kataloga, ali samo ako nije ni u jednoj porudžbini. Proizvod koji je već poručivan označite kao **Neaktivan** – komercijalisti ga više ne vide, a istorija ostaje.

### Uvoz iz Excela
Za veći broj artikala brže je da ih uvezete iz Excela.

![Uvoz iz Excela](slike/admin/11-uvoz.png)

1. **Preuzmi primer fajla** – Excel sa pravim nazivima kolona i primerima. **Obrišite primere** pre uvoza, pa upišite svoje artikle.
2. **Izaberi fajl** – vaš .xlsx fajl (prvi red su nazivi kolona).
3. **Pregled** – prikazuje šta će se desiti, ništa se još ne upisuje.

Kolone su: **Šifra**, **Naziv**, **Barkod**, **Proizvođač**, **Cena bez PDV**, **PDV %**, **Komada u pakovanju**, **Transportno pakovanje (komada)**, <!-- modul: stock -->**Stanje (u jedinici mere)**, <!-- /modul --><!-- modul: expiry -->**Prati rok (da/ne)**, <!-- /modul -->**Barkod kutije** i **Jedinica mere**. Samo **Naziv** je obavezan za novi artikal. Primeri u fajlu imaju šifre PRIMER-1, PRIMER-2… da se nikad ne poklope sa vašim pravim artiklom.

![Pregled uvoza](slike/admin/12-uvoz-pregled.png)

1. **Pregled: Novi 9 · Izmena 0 · Greška 0** – koliko artikala će biti dodato, izmenjeno i koliko redova ima grešku. Red sa greškom se ne uvozi, ostali ne zavise od njega.
2. **Potvrdi uvoz** – upisuje artikle.

Kako se artikal prepoznaje: prvo po **šifri**, pa po **barkodu**, a ako nema ni jedno, po **tačnom nazivu**. Postojeći artikal se izmeni, a novi se doda. **Prazna ćelija ne menja postojeću vrednost.**<!-- modul: stock --> Kolona **Stanje** postavlja količinu u magacinu (u izabranoj jedinici mere).<!-- /modul --><!-- modul: expiry --> Kolona **Prati rok** uključuje ili isključuje praćenje roka.<!-- /modul -->

---

## 6. Kupci

Na stranici **Kupci** vodite spisak kupaca koje komercijalisti biraju pri porudžbini. Polje **Pretraga** iznad tabele traži po nazivu, PIB-u, adresi, emailu i telefonu.

![Kupci](slike/admin/13-kupci.png)

1. **Uvoz** – unos kupaca iz Excela, isto kao kod proizvoda. Kolone su **Naziv**, **Adresa**, **Email**, **Telefon**, **PIB**, **Matični broj**, **Ulica i broj**, **Grad**, **Poštanski broj**, **Država** i **Valuta plaćanja (dana)** (primer fajla se preuzima u prozoru za uvoz). Kupac se prepoznaje po PIB-u, a ako ga nema, po tačnom nazivu. Prazna ćelija ne briše ono što već piše.
2. **Ime** (obavezno), **Adresa**, **Email**, **Telefon** i **Valuta plaćanja (dana)** – za koliko dana kupac plaća (0 = odmah, prazno = nije određena). Valuta se upisuje u porudžbinu kad se napravi, štampa se na fakturi zajedno sa **datumom dospeća**<!-- modul: sef --> i koristi se za rok plaćanja na e-fakturi<!-- /modul -->. Promena valute važi za nove porudžbine.
3. **PIB** i **Matični broj** – navode se na fakturi<!-- modul: sef --> i potrebni su za slanje e-faktura (SEF)<!-- /modul -->.
   **Ulica i broj**, **Grad**, **Poštanski broj** i **Država** (RS) – adresa za fakturu; slobodno polje **Adresa** ostaje za prikaz.
4. **Kreiraj kupca**, a za postojećeg kupca **Izmeni** otvara istu formu (**Sačuvaj izmene**). Kolona **Podaci za fakturu** pokazuje da li kupcu išta nedostaje (npr. matični broj ili poštanski broj). Ako kupac sa istim nazivom već postoji, portal i aplikacija pitaju da li ipak želite da ga sačuvate – isti kupac unet dva puta deli porudžbine na dva mesta.
5. **Deaktiviraj** / **Aktiviraj** – neaktivan kupac nestaje komercijalistima i ne može da dobije novu porudžbinu, a stare porudžbine ostaju netaknute.
6. **Obriši** – briše kupca (traži potvrdu), ali samo ako nema nijednu porudžbinu; inače koristite **Deaktiviraj**.

Unos se proverava: ime je obavezno, email mora biti ispravan, PIB ima samo cifre (6–15), a cena, PDV (0–100) i popusti (0–100) ne mogu biti negativni.

Novi kupac se odmah pojavljuje komercijalistima. U aplikaciji dugme **i** pored kupca pokazuje njegove osnovne podatke: naziv, ulicu i mesto, telefon, email i valutu plaćanja.

> Podatke kupca možete da menjate i u aplikaciji (**Admin** → **Kupci** → ikonica olovke, odeljak 14), ali matični broj i adresu za fakturu unosite u portalu.

---

## 7. Narudžbine

Stranica **Narudžbine** prikazuje sve porudžbine firme, najnovije prve, po 50 na strani. Ispod tabele piše koliko ih ukupno ima, uz dugmad **Prethodna** i **Sledeća**.

![Narudžbine](slike/admin/14-narudzbine.png)

1. **Filteri**: status (<!-- modul: warehouse -->Nova, U pripremi, Poslato, Odbijeno, Otkazano<!-- /modul --><!-- modul: !warehouse -->Nova, Otkazano<!-- /modul -->) i period (**Od** / **Do**). Polje **Kupac ili broj fakture** traži porudžbinu po delu naziva kupca ili broja fakture, u svim stranama odjednom.
2. **Tabela**: kupac, status, **Broj fakture** (dodeljuje se kad se porudžbina pošalje), broj stavki, ukupan iznos, ko je kreirao i datum.
3. **Detalji** – otvara dokumente porudžbine: narudžbenicu, otpremnicu i fakturu.
4. **Obriši** – brisanje porudžbine. Moguće je samo dok je porudžbina **Nova** i dok za nju nije izdata faktura.
<!-- modul: warehouse -->
5. **Vrati na pakovanje** – samo uz porudžbine u statusu **Poslato**.

### Poslata je pogrešna količina

1. Uz porudžbinu kliknite **Vrati na pakovanje** i upišite razlog.
2. Faktura se stornira<!-- modul: stock -->, poslata količina se vraća na stanje<!-- /modul -->, a porudžbina ponovo dobija status **U pripremi**.
3. Na stranici **Magacin** ispravite količine (vi ili magacioner koji ju je pakovao) i kliknite **Pošalji**. Nastaje nova faktura sa novim brojem.

Ako je faktura poslata na SEF, prvo je tamo otkažite ili stornirajte.
<!-- /modul -->

### Narudžbenica, otpremnica i faktura

![Detalji porudžbine](slike/admin/15-narudzbina-detalji.png)

1. **Narudžbenica / Otpremnica / Faktura** – prebacivanje između dokumenata.
2. **Štampaj / Sačuvaj PDF** – štampa ili čuva dokument.

- **Narudžbenica** pokazuje artikle i količine koje je kupac naručio, bez cena. To nije faktura. Cene, popuste i ukupan iznos porudžbine vidite iznad nje, u delu **Cene i popusti (nisu na narudžbenici)**.
- **Otpremnica** ide uz robu i nema cene. Na njoj su barkodovi artikala, broj pakovanja (kolona **Pak.**) i barkod sa brojem otpremnice. <!-- modul: warehouse -->Broj dobija kada magacin pošalje porudžbinu, a do tada na njoj piše „NACRT“.<!-- /modul --><!-- modul: !warehouse -->Pravite je dugmetom **Napravi otpremnicu**.<!-- /modul --> Mesto isporuke, prevoznika, vozilo i vozača upisujete u **<!-- modul: warehouse -->Podaci o prevozu<!-- /modul --><!-- modul: !warehouse -->Napravi otpremnicu<!-- /modul -->**. Prazna polja znače: adresa kupca, adresa vaše firme i sopstveni prevoz.
- **Faktura** se vidi kada je izdata.

Na svim dokumentima su podaci vaše firme i **logo**, ako ga je vlasnik sistema dodao.

### Fakture

Na stranici **Fakture** su sve izdate fakture.

![Fakture](slike/admin/28-fakture.png)

1. **Izdate fakture / Čekaju fakturu** – drugi spisak su porudžbine za koje faktura može da se izda, a nije izdata.
2. **Pretraga i filteri** – broj fakture, kupac ili PIB, status i period (po datumu izdavanja).
3. **Izvezi u Excel** – fajl za knjigovođu: po jedan red za svaku fakturu iz izabranih filtera, sa osnovicom i PDV-om po stopama. Stornirane su u spisku, ali ne ulaze u zbir.
4. **Otvori** – prikaz fakture i štampa.
5. **Storniraj** – poništava fakturu, uz obavezan razlog.

**Pre prve fakture** podesite brojeve: dugme **Numeracija faktura** gore desno na stranici **Fakture**.

- **Automatska** – upišete **oznaku** (do 10 slova i cifara, npr. VM) i **sledeći broj**. Broj ima oznaku, redni broj i godinu, pa je prva faktura u 2027. VM/0001/2027. Ako nastavljate brojeve iz starog programa, upišite sledeći slobodan broj. Tokom godine broj može samo da se poveća. Niz je jedan za celu firmu: prva faktura za bilo kog kupca je VM/0001/2027, sledeća (za istog ili drugog kupca) VM/0002/2027, i tako redom. Svakog 1. januara niz sam počinje od 1, sa novom godinom u broju. Isto važi i za otpremnice (OTP/0001/2027).
- **Ručni unos** – broj upisujete sami za svaku fakturu.
<!-- modul: warehouse -->

Bez oznake porudžbina ne može da se pošalje. Možete da je upišete i u aplikaciji: dok nije podešena, polja su na vrhu kartice **Magacin**.
<!-- /modul -->

<!-- modul: warehouse -->
**Izdavanje:** faktura nastaje sama kada magacin pošalje robu, prema spakovanim količinama. Ručno je izdajete samo posle storniranja: **Čekaju fakturu** → **Izdaj fakturu**.
<!-- /modul -->
<!-- modul: !warehouse -->
**Izdavanje:** **Čekaju fakturu** → **Izdaj fakturu** (ili **Narudžbine** → **Detalji** → **Faktura**).
<!-- /modul -->
- U prozoru proverite **datum prometa** i **datum dospeća**, po želji upišite napomenu i pogledajte kako će faktura izgledati. Broj se dodeljuje tek kada kliknete **Izdaj fakturu** (ako firma numeriše ručno, upisujete ga sami).
- Ako nedostaje obavezan podatak (na primer PIB ili adresa kupca), prozor ga navodi. Dopunite ga na stranici **Kupci**, ili izdajte fakturu i posle dopune kliknite **Dopuni** na spisku faktura.
- Ako stavka ima stopu PDV-a 0%, upisujete osnov po kome se PDV ne obračunava.
- Ako vaša firma nije u sistemu PDV-a, faktura nema PDV i to na njoj piše. Taj podatak podešava vlasnik sistema.

> **Izdata faktura se ne menja.** Na njoj ostaju podaci i cene od dana izdavanja, i kad kasnije promenite kupca ili cenovnik. Grešku ispravljate storniranjem i novom fakturom. Broj stornirane fakture se ne koristi ponovo.

> Ako su i vaša firma i kupac u sistemu PDV-a, faktura mora da se pošalje preko **SEF-a**. Odštampana faktura je tada samo kopija.

<!-- modul: sef -->
### E-faktura preko SEF-a

U meniju je stranica **Integracije**, a uz porudžbine dugme **SEF**.

**Podešavanje (jednom):**
1. Na SEF portalu (Podešavanja → API menadžment) administrator firme napravi **API ključ**. Za probu koristite **demo** SEF, a ključ za demo i za produkciju su različiti.
2. Na stranici **Integracije** (tab **SEF**) postoje dva odvojena unosa: **Demo** i **Produkcija**. Upišite ključ u pravi unos i kliknite *Sačuvaj*. Oba ključa mogu da stoje istovremeno, jedan ne briše drugi. Ključ se čuva šifrovan i posle čuvanja se više ne prikazuje (vidi se samo njegov kraj).
3. Kliknite **Proveri vezu** uz taj ključ. Treba da piše „Veza radi“.
4. U polju **Okruženje u kome se šalju fakture** izaberite Demo ili Produkciju (označeno je „u upotrebi“), uključite **Slanje faktura na SEF** i po potrebi podesite **rok plaćanja** (dana). Produkciju izaberite tek kad ceo tok proverite na demo okruženju.

**Izdavanje fakture:** na stranici **Narudžbine** kliknite **SEF** uz <!-- modul: warehouse -->otpremljenu<!-- /modul --><!-- modul: !warehouse -->novu<!-- /modul --> porudžbinu.
- Program pokazuje šta još nedostaje (na primer kupcu matični broj ili adresa, firmi PIB ili tekući račun, jedinici mere UBL šifra). Podatke kupca dopunjujete na stranici **Kupci**, a podatke firme (PIB, matični broj, adresa, PDV status, tekući račun) i šifre jedinica mere menja vlasnik sistema, pa mu se obratite. Posle dopune otvorite prozor ponovo.
- Prikazani su datum izdavanja (uvek današnji), datum prometa<!-- modul: warehouse --> (datum otpreme)<!-- /modul -->, rok plaćanja i iznosi po stopi PDV-a.
- **Proveri na SEF-u (demo)** proverava fakturu bez izdavanja, a samo je dostupno na demo okruženju.
- **Pošalji na SEF** izdaje fakturu i troši njen broj. Dvostruki klik ne pravi dve fakture.
- **Osveži status** pokazuje šta SEF kaže (poslata, odobrena, odbijena). **Otkaži** radi dok kupac nije odobrio fakturu, a posle odobrenja ostaje **Storniraj** (razlog je obavezan).
<!-- modul: !warehouse -->
- Vaša firma nema otpremu iz magacina, pa se faktura izdaje direktno iz **nove** porudžbine: sami birate **datum prometa** (ne posle današnjeg), a broj fakture se dodeljuje pri slanju (ako firma numeriše ručno, upisujete ga u prozoru).
<!-- /modul -->
- Porudžbina sa izdatom fakturom se **ne menja**: ne može da se izmeni, obriše ni da joj se promeni status. Prvo otkažite ili stornirajte fakturu. Kada to uradite u prozoru **SEF**, i faktura na stranici **Fakture** postaje stornirana.
- Ako SEF ne odgovori, status ostaje „Slanje u toku“. Dugme **Pokušaj ponovo** šalje isti zahtev i ne pravi drugu fakturu.
- Ako SEF odbije fakturu, razlog se prikazuje u prozoru (greška i šifra).
<!-- /modul -->

### Šta znače statusi
| Status | Značenje |
|---|---|
<!-- modul: warehouse -->
| **Nova** | Komercijalista je poslao porudžbinu, magacin je još nije preuzeo. |
| **U pripremi** | Magacin je preuzeo i pakuje. |
| **Poslato** | Magacin je poslao robu. Dodeljen je broj fakture. |
| **Odbijeno** | Magacin je odbio porudžbinu, razlog je upisan. |
<!-- /modul -->
<!-- modul: !warehouse -->
| **Nova** | Komercijalista je poslao porudžbinu. |
<!-- /modul -->
| **Otkazano** | Komercijalista je otkazao (moguće dok je Nova). |

<!-- modul: warehouse -->
> Brojevi faktura idu redom sa prefiksom koji je podešen za firmu (npr. VM/0001/2027) i svake godine počinju od 1. Ako se poslata porudžbina vrati na pakovanje, njena faktura se stornira, a novo slanje pravi novu fakturu sa novim brojem.
<!-- /modul -->

---

<!-- modul: warehouse -->
## 8. Magacin i Stanje

U meniju je **Magacin**<!-- modul: stock --> i **Stanje**<!-- /modul -->. Administrator ima ista prava kao magacioner: može da preuzme i pakuje porudžbine<!-- modul: stock -->, da radi prijem robe, popis i otpis<!-- /modul -->. Detalji sa slikama su u **uputstvu za magacin** (`magacin.md`). U kratkim crtama:

- **Magacin** – spisak porudžbina za pakovanje (**Nova** i **U pripremi**), sa dugmićima **Preuzmi**, **Pošalji**, **Vrati u red**, **Odbij** i **Otpremnica**.
<!-- modul: stock -->
- **Stanje** – stanje svih artikala (**Na stanju**, **Rezervisano**, **Slobodno**<!-- modul: expiry -->, **Najraniji rok**<!-- /modul -->), prijem, popis, istorija promena po artiklu<!-- modul: expiry --> i spisak artikala kojima ističe rok<!-- /modul -->.

> Stanje se menja prijemom, popisom i slanjem porudžbina. Ako ne odgovara stvarnom, uradite **Popis**.
<!-- /modul -->

---
<!-- /modul -->

<!-- modul: reports -->
## 9. Izveštaji

**Izveštaji** pokazuju kako teče posao u izabranom periodu.

![Izveštaji](slike/admin/16-izvestaji.png)

1. **Od / Do** – period (po datumu kreiranja porudžbine). Stranica se otvara sa poslednjih 12 meseci. Pored je prosečno vreme od porudžbine do slanja u satima.
2. **Po statusu** – koliko porudžbina je u svakom statusu i njihov ukupan iznos.
3. **Po komercijalisti** – koliko je ko napravio porudžbina, koliko je poslato, odbijeno i otkazano.
4. **Po magacioneru** – koliko je ko poslao i odbio porudžbina.

---
<!-- /modul -->

<!-- modul: focus -->
## 10. Roba u fokusu

Ovde birate artikle na koje komercijalisti treba da obrate posebnu pažnju: nešto ima previše na lageru, nekom artiklu ističe rok ili je u akciji. Komercijalisti ih u aplikaciji vide naglašene, uz vašu napomenu.

![Roba u fokusu](slike/admin/17-roba-u-fokusu.png)

1. **Dodaj artikal u fokus**. Ispod naslova piše koliko je artikala trenutno u fokusu i koliko ih najviše može biti (npr. **U fokusu: 2 od 20**).
2. **Predlozi** – sistem sam predlaže artikle sa velikim viškom (zalihe za 90 dana i više, ili bez prodaje u poslednjih 30 dana) i artikle kojima ističe rok. Dodir na **Dodaj u fokus** otvara formu sa već izabranim razlogom.
3. **Spisak artikala u fokusu** – razlog, napomena, preporučeni rabat, do kad je u fokusu i zaliha. **Izmeni** menja podatke, a **Ukloni iz fokusa** skida artikal sa liste.
4. **Ograničenja** – važe za vašu firmu (vidi niže).
5. **Prodaja robe u fokusu** – izveštaj o prodaji ovih artikala (vidi niže).

### Dodavanje artikla u fokus

![Dodavanje u fokus](slike/admin/18-fokus-dodaj.png)

1. **Artikal** – potražite ga (polje **Pretraga artikala**) pa izaberite. Moguće su samo aktivni artikli koji još nisu u fokusu.
2. **Razlog**: **Višak na lageru**, **Ističe rok**, **Akcija** ili **Ostalo**. **Ističe rok** može samo za artikal kome se prati rok trajanja (odeljak 5), jer inače komercijalista ne bi video nijedan datum.
3. **Napomena za komercijaliste** – kratka poruka (do 300 znakova), npr. „Višak, ponudi svima“.
4. **Preporučeni rabat** – opciono; upisujete bilo koju vrednost od 0 do 100 %. Ne mora da bude među dodatnim popustima artikla (odeljak 5): dok je artikal u fokusu, komercijalista sme da poruči baš tu vrednost. Kad artikal izađe iz fokusa, ta vrednost više ne važi za nove porudžbine. Ako je rabat veći od granice iz **Ograničenja** (podrazumevano 50 %), portal pita da li ste sigurni – zaštita od greške u kucanju (npr. 90 umesto 9). Komercijalista jednim dodirom primenjuje preporuku ili izabere drugu vrednost sa liste dodatnih popusta.
5. **U fokusu do** – opciono. Posle tog datuma artikal sam izlazi iz fokusa.
6. **Sačuvaj**.

Ako je izabrani artikal neaktivan ili nema zalihu, forma to napiše žutim upozorenjem. Artikal ipak možete da sačuvate u fokusu.

Šta vide komercijalisti: narandžastu oznaku sa razlogom i napomenom, preporučeni popust sa dugmetom **Primeni**, a artikli u fokusu su na vrhu kataloga. Kod razloga **Ističe rok** vide **datum isteka i količinu** koja ističe (to je jedino mesto gde komercijalisti vide rok) i dužni su da kupca upozore.

> Neaktivan artikal se ne prikazuje komercijalistima ni kad je u fokusu.

### Ograničenja
- **Najviše artikala u fokusu** – podrazumevano 20. Kad je granica dostignuta, novi artikal se ne može dodati dok neki ne uklonite ili mu ne istekne datum **U fokusu do**. 0 znači bez ograničenja. Previše artikala u fokusu gubi smisao, jer su svi na vrhu kataloga.
- **Rabat iznad kog se traži potvrda (%)** – podrazumevano 50. Veći rabat je dozvoljen, ali ga morate potvrditi.

Prazno polje vraća podrazumevanu vrednost. Promenu sačuvajte dugmetom **Sačuvaj** u tom delu.

### Prodaja robe u fokusu
Ispod liste je izveštaj: izaberite period (**Od / Do**, podrazumevano tekući mesec) i vidite ukupnu vrednost i broj porudžbina sa artiklima iz fokusa, prodaju po artiklu i po komercijalisti. Računaju se stavke koje su **bile u fokusu u trenutku naručivanja**, bez otkazanih i odbijenih porudžbina.

---
<!-- /modul -->

<!-- modul: targets -->
## 11. Ciljevi

Na stranici **Ciljevi** postavljate ciljeve prodaje komercijalistima i pratite koliko su ostvarili.

![Ciljevi](slike/admin/19-ciljevi.png)

1. **Mesec / Kvartal / Godina** i strelice za pomeranje perioda. Komercijalista u aplikaciji vidi samo **mesečni** cilj, a kvartalne i godišnje vidite samo vi.
2. **Kopiraj prethodni period** – prepisuje ciljeve iz prethodnog perioda tamo gde još nisu postavljeni.
3. **Predloži cilj (prošla godina +%)** – popunjava prazna polja ostvarenjem iz istog perioda prošle godine uvećanim za procenat iz polja **Povećanje %**. Predlog se ne čuva dok ne pritisnete **Sačuvaj**.
4. **Tabela** – za svakog komercijalistu četiri cilja: **Prodaja (neto, RSD)**, **Porudžbine**, **Kupci** (broj različitih kupaca) i **Roba u fokusu (RSD)**. Ispod svakog polja su **Ostvareno**, traka sa procentom i **Isti period prošle godine** (uz razliku u procentima). Prazno polje znači da cilj nije postavljen, a **Sačuvaj** čuva red.

Kako se računa ostvarenje: porudžbine komercijaliste u izabranom periodu, čim su potvrđene, bez otkazanih i odbijenih. Poslate se računaju po stvarno poslatoj količini. Iznosi su bez PDV-a. Komercijalista ne vidi poredak kolega, samo svoj napredak.

---
<!-- /modul -->

<!-- modul: visits -->
## 12. Obilasci radnji

Na stranici **Obilasci** pravite **rute** komercijalistima: koje radnje obilaze i koliko često. Komercijalista svoju rutu vidi u aplikaciji, na kartici **Obilazak**, i tamo beleži šta je obavio. Stranica ima dve kartice: **Plan** i **Zone**.

**Plan**

![Obilasci - plan](slike/admin/24-obilasci-plan.png)

1. **Komercijalista** – izaberite čiju rutu gledate.
2. **Kreiraj rutu** – dodaje radnje na rutu (opis ispod).
3. **Kratak pregled** – koliko je obilazaka ovog meseca obavljeno od planiranih i koliko je preskočeno.
4. **Kalendar** – uz svaki dan stoji broj obiđenih od planiranih (npr. 1/2). Strelicama prelazite na drugi mesec. Kliknite dan da vidite njegove radnje.
5. **Radnje izabranog dana** – status (Planirano, Obavljeno, Preskočeno), beleška komercijaliste, **učestalost** (možete je promeniti u padajućoj listi) i **Ukloni iz rute**.

**Kreiranje rute**

![Kreiraj rutu - dan](slike/admin/25-nova-ruta-dan.png)

1. Izaberite **komercijalistu**.
2. U kalendaru izaberite dan **prve posete** (ne može dan u prošlosti). Ruta se ponavlja **istog dana u nedelji**.
3. Kliknite **Počni**.

![Kreiraj rutu - kupci](slike/admin/26-nova-ruta-kupci.png)

1. **Kupci iz zone** – suzite listu na jednu zonu (ili tražite po nazivu).
2. **Lista kupaca** – štiklirajte radnje koje idu na rutu. Kupac koji je već na nečijoj ruti je siv i uz njega piše čiji je i kog dana: **jedan kupac može biti samo na jednoj ruti**, da se posete ne preklapaju.
3. **Učestalost** – koliko puta mesečno se radnja obilazi: **1×** (svake 4 nedelje), **2×** (svake 2 nedelje) ili **4×** (svake nedelje, podrazumevano).
4. **Sačuvaj rutu** – u zagradi je broj izabranih radnji.

Rute pravi samo administrator. Kupca premeštate na drugu rutu tako što ga uklonite sa stare (**Ukloni iz rute**) i dodate na novu. Ako komercijalista jedan dan ne stigne do radnje, u aplikaciji je **preskoči uz belešku**; poseta se ne premešta na drugi dan.

**Zone**

![Obilasci - zone](slike/admin/27-obilasci-zone.png)

1. **Kreiraj zonu** – upišite naziv (npr. „Novi Sad centar“), pa dodajte kupce. Zona grupiše radnje koje su blizu, pa se lakše biraju za istu rutu.
2. **Lista zona** – sa brojem kupaca. Kliknite zonu da vidite njene kupce.
3. **Dodaj kupce** (pretraga i štikliranje; kupac iz druge zone prelazi u ovu), **Preimenuj** i **Obriši zonu**. Brisanjem zone kupci ostaju, samo više nisu ni u jednoj zoni, a njihove rute se ne menjaju.
4. **Izbaci iz zone** – kupac ostaje, samo bez zone.

Zonu kupca možete da izaberete i u formi za **Kupca**.

---
<!-- /modul -->

## 13. Zaduženja

Stranica **Zaduženja** pokazuje račun za korišćenje Easy Order i kako da ga platite.

![Zaduženja](slike/admin/08-zaduzenja.png)

1. **Za uplatu** – ukupan iznos otvorenih zaduženja i **rok plaćanja**. Na vrhu portala (i u aplikaciji pri prijavi) stoji obaveštenje kad se pojavi novo zaduženje.
2. **IPS QR kod** – skenirajte ga u aplikaciji vaše banke i uplata se popuni sama (iznos, račun, poziv na broj).
3. **Podaci za uplatu** – primalac, račun, svrha i **poziv na broj** za ručnu uplatu.
4. **Otvorena zaduženja** – svaka profaktura (npr. PR-2026-0002) sa razlogom: cena paketa, dodatni nalozi i dodatni moduli.
5. **Istorija** – sve izdate profakture.

Zaduženje se izdaje za naredni mesec i obično dospeva prvog u mesecu. Obaveštenje o novom zaduženju, podsetnik posle roka i upozorenje pre blokade stižu emailom administratorima (i na email računovodstva ako je upisan). Kad uplata stigne, Easy Order je evidentira i zaduženje nestaje sa liste otvorenih.

> **Ne kasnite sa uplatom.** Ako zaduženje ostane neplaćeno nekoliko dana posle roka, korišćenje sistema se **blokira**: komercijalisti i magacioneri se ne mogu prijaviti, a vi možete da se prijavite samo da vidite stranicu **Zaduženja**. Posle evidentirane uplate pristup se vraća. Ako ste platili, a nalog je blokiran, javite se Easy Order podršci.

---

## 14. Aplikacija na telefonu

Administrator se u Android aplikaciju prijavljuje istim emailom i lozinkom. Dole su kartice **Porudžbina**, <!-- modul: warehouse -->**Magacin**, <!-- /modul -->**Istorija** i **Admin**.

- **Porudžbina** i **Istorija** rade kao kod komercijaliste (vidi uputstvo za komercijalistu, `komercijalista.md`). Administrator vidi istoriju svih porudžbina firme.
<!-- modul: warehouse -->
- **Magacin** – pakovanje<!-- modul: stock -->, prijem, popis<!-- /modul --><!-- modul: expiry --> i rokovi<!-- /modul -->, kao u uputstvu za magacin.
<!-- /modul -->
- **Admin** – proizvodi i kupci, opisano niže.

### Admin – proizvodi i kupci

![Admin kartica](slike/admin/20-app-admin-lista.png)

1. **Proizvodi / Kupci** – prekidač između dva spiska.
2. **Stavka** – slika, ime, proizvođač i cena.
3. **Izmena** (olovka).
4. **Brisanje** (kanta, traži potvrdu).
5. **+** – dodavanje novog proizvoda ili kupca.

### Forma za proizvod
Ista polja kao u portalu (odeljak 5), na kliznom panelu.

![Forma za proizvod u aplikaciji](slike/admin/21-app-proizvod-forma.png)

1. **Slika** – dodirnite da izaberete sliku sa telefona (aplikacija traži dozvolu za galeriju).
2. **Naziv**.
3. **Šifra** (ispod nje je **Proizvođač**).
4. **Cena bez PDV-a** i **PDV stopa**.

![Rabati i jedinica mere](slike/admin/22-app-proizvod-forma-2.png)

1. **Rabati (%)** – **Podrazumevani** popust (zvezdica označava izabrani) i polje **ili unesite**.
2. **Opcije dodatnog popusta (%)** – dodirom birate koje vrednosti komercijalista sme da koristi (izabrane su zelene).
3. **Jedinica mere** – komad, kg, litar…

Klizanjem naniže su još **Komada u pakovanju**, **Barkod** i **Barkod kutije** (uz ikonicu kamere da ih skenirate), **Transportno pakovanje**, prekidač **Aktivan (vidljiv komercijalistima)**<!-- modul: expiry --> i **Prati rok trajanja**<!-- /modul -->, pa **Sačuvaj**.

### Forma za kupca

![Forma za kupca u aplikaciji](slike/admin/23-app-kupac-forma.png)

1. **Naziv** (obavezno).
2. **Valuta plaćanja (dana)** – prazno = nije određena.
3. **PIB**, a pod njim **Adresa** i **Email**.
4. **Telefon** – pozivni broj i broj.
5. **Sačuvaj**.

Isti obrazac služi i za izmenu postojećeg kupca (olovka na spisku).

---

## 15. Šta administrator firme ne menja

Neka podešavanja firme menja samo Easy Order tim:

- naziv, adresa, PIB, matični broj, račun i **logo** koji se štampaju na fakturi,
- **paket i moduli** firme (šta je uključeno u meniju, uključujući dodatke) i broj naloga,
<!-- modul: expiry -->
- pragovi upozorenja o **roku trajanja** (podrazumevano 30, 15 i 5 dana),
<!-- /modul -->
- izdavanje i evidentiranje uplata.

Za izmenu bilo čega od ovoga obratite se Easy Order podršci.

---

## 16. Česta pitanja i problemi

**Zaposleni ne dobija email sa pozivnicom.**
Proverite da li je email ispravno upisan i da li je u spamu. Ako slanje nije uspelo, portal prikaže privremenu lozinku koju mu predajete lično. Možete mu u **Izmeni** poslati i novu privremenu lozinku.

**Zaposleni je zaboravio lozinku.**
Može da pritisne **Zaboravljena lozinka?** na ekranu za prijavu, ili mu vi u **Izmeni** pošaljete novu privremenu lozinku.

**Zaposleni ne može da se prijavi, a piše „Previše neuspešnih pokušaja“.**
Nalog se zaključava posle pet pogrešnih lozinki (na 15 minuta). U **Korisnici** pored njegovog imena piše **Zaključan** – pritisnite **Otključaj** i može odmah ponovo da se prijavi. Nalog otključava i slanje nove privremene lozinke ili njegov uspešan reset lozinke preko emaila.

**„Dostignut je broj naloga za ovu ulogu.“**
Paket nema više naloga te uloge. Pogledajte **Nalozi i paket** i obratite se Easy Order podršci za dodatni nalog, ili deaktivirajte nalog koji vam ne treba.

**Komercijalista ne vidi neki artikal.**
Artikal je **neaktivan** ili ne postoji. Proverite u **Proizvodi** da li je označen kao **Aktivan** i da li ima cenu.

<!-- modul: !targets -->
**Komercijalista ne vidi karticu „Moj učinak“.**
Firma nema modul **Ciljevi**. Obratite se Easy Order podršci.

<!-- /modul -->

**Artikal se ne uvozi iz Excela.**
Pogledajte pregled pre potvrde: red sa greškom piše razlog (npr. barkod već postoji kod drugog artikla, ili je naveden barkod kutije bez „Komada u pakovanju“).

**Ne mogu da obrišem porudžbinu.**
Brisanje je moguće samo dok je porudžbina **Nova**.<!-- modul: warehouse --> Posle preuzimanja u magacin porudžbina se ne briše.<!-- /modul -->

**Portal pita za lozinku iako sam se prijavio.**
Sesija je istekla, prijavite se ponovo.

**Nalog je blokiran / „Pretplata je istekla“.**
Proverite stranicu **Zaduženja**. Ako je zaduženje plaćeno, javite se Easy Order podršci.
