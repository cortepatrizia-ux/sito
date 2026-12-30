
/* ================= IMPOSTAZIONI (modificabili dal pannello) ================= */
var DEF={
 sup:[40,40,30,30],            // supplemento per la 3ª, 4ª, 5ª, 6ª persona (€/notte)
 kidDisc:8,                     // sconto €/notte per ogni bambino 3–6 anni oltre i primi 2 posti
 infantMax:2, kidMin:3, kidMax:6, // 0–2 gratis e fuori capienza; 3–6 scontati; dai 7 come adulti
 maxInfants:2,                  // neonati ammessi per appartamento (culla fornita)
 deposit:30,                    // caparra %
 plans:{std:{on:true,pct:0},nr:{on:true,pct:-6},flex:{on:true,pct:15}},
 cancel:{std:{free:30,dep:21},flex:{free:7}},
 tax:{eur:1,age:10},            // tassa di soggiorno: €/persona/notte oltre i 10 anni, pagata in struttura
 pay:{carta:true,paypal:true},
 redirect:'https://book.octorate.com/octobook/site/reservation/index.xhtml?codice=667921', // finché i pagamenti non sono collegati: la prenotazione si completa su Octorate
 apts:[[4,0],[4,1],[4,1],[4,0],[4,0],[4,1],[2,0],[3,1],[4,1],[2,0],[4,1],[4,1],[2,0],[6,2],[6,2],[6,2]].map(function(x,i){return{n:['Flora','Mirella','Clara','Angela','Augusta','Wanda','Nella','Fiorenza','Gigia','Zefferina','Gino','Richetto','Tullio','Gigi','Ciccio','To'][i],cap:x[0],bed:x[1],on:true}})
};
var FOTO={flora:10,mirella:13,clara:13,angela:11,augusta:12,wanda:9,nella:7,fiorenza:10,gigia:11,zefferina:9,gino:10,richetto:9,tullio:7,gigi:14,ciccio:13,to:11}; /* numero di foto per appartamento: aggiungi qui quando carichi le altre */
function slug(n){return String(n).toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'')}
function gallery(ap,i){var k=slug(ap.n),n=FOTO[k]||0;if(!n)return'';var h='',ord=(INFO[i]&&INFO[i].ordine)||Array.from({length:n},function(_,z){return z+1});ord.forEach(function(j,jj){var f=PFX+'foto/'+k+'/'+(j<10?'0':'')+j;h+='<img loading="'+(jj==0?'eager':'lazy')+'" src="'+f+'_s.jpg" data-big="'+f+'.jpg" data-g="'+i+'" data-j="'+jj+'" alt="'+esc(ap.n)+' '+(jj+1)+'">'})
 return'<div class="gal" id="gal'+i+'">'+h+'</div><div class="gcnt"><span id="gc'+i+'">1</span>/'+n+'</div>'}
var FNB='https://sjtwtodkdmhzmueywqxv.supabase.co/functions/v1/',KEY=window.BE_KEY||'';var PFX=(window.PFX!=null?window.PFX:'../');var INFO=window.APT_INFO||[];
var SET=load();if(SET.live==null){SET.live=true;SET.fn='booking-engine'}if(SET.redirect==null)SET.redirect=DEF.redirect;
var LIVE=null,PRODS=null; /* risposta Octorate per le date cercate */
function be(body){return fetch(FNB+(SET.fn||'booking-engine'),{method:'POST',headers:{'Content-Type':'application/json',apikey:KEY,Authorization:'Bearer '+KEY},body:JSON.stringify(body)}).then(function(r){return r.json().then(function(j){if(!r.ok||j.error)throw new Error(j.error||('HTTP '+r.status));return j})})}
function liveFor(ap){if(!LIVE)return null;var k=slug(ap.n);for(var q=0;q<LIVE.appartamenti.length;q++)if(slug(LIVE.appartamenti[q].nome)===k)return LIVE.appartamenti[q];return null}
function load(){try{var v=JSON.parse(localStorage.getItem('cp_be_set2')||'null');if(v&&v.apts)return v}catch(e){}return JSON.parse(JSON.stringify(DEF))}
function save(){try{localStorage.setItem('cp_be_set2',JSON.stringify(SET))}catch(e){}}

/* ================= PREZZO BASE (prova) =================
   Nella versione finale arriva da Octorate (Booking Engine Search / calendario).
   Qui: prezzo di prova per stagione, solo per vedere i calcoli. */
function baseRate(apt,dateStr){var lv=SET.live&&liveFor(apt);if(lv){for(var q=0;q<lv.notti.length;q++)if(lv.notti[q].data===dateStr)return lv.notti[q].prezzo;return 0}var m=+dateStr.slice(5,7),b=apt.cap>=6?150:apt.cap>=4?110:85;
 if(m>=6&&m<=8)b+=40;else if(m==5||m==9)b+=20;return b}
function mockAvailable(i,ci){var h=0,s=ci+'|'+i;for(var k=0;k<s.length;k++)h=(h*31+s.charCodeAt(k))%997;return h%5!==0}

/* ================= CALCOLO ================= */
function occupancy(adults,ages){var inf=0,k=0,a=adults;
 ages.forEach(function(x){if(x<SET.kidMin)inf++;else if(x<=SET.kidMax)k++;else a++});
 return{a:a,k:k,inf:inf,persons:a+k}}
function nightly(base,o){
 var extra=Math.max(0,o.persons-2),kidsInBase=Math.max(0,Math.min(o.k,2-o.a)),kidsExtra=o.k-kidsInBase,p=base;
 for(var i=0;i<extra;i++)p+=+SET.sup[i]||0;
 return p-kidsExtra*SET.kidDisc}
function nights(ci,co){return Math.round((Date.parse(co)-Date.parse(ci))/864e5)}
function addDays(d,n){var x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}
function quote(apt,ci,co,o){var tot=0,n=nights(ci,co),rows=[];
 for(var i=0;i<n;i++){var d=addDays(ci,i),b=baseRate(apt,d),v=nightly(b,o);rows.push({d:d,b:b,v:v});tot+=v}
 return{std:tot,n:n,rows:rows}}
// prezzo di una tariffa: con Octorate collegato usa i prezzi veri delle tariffe NR e FL (stessa proporzione sullo standard,
// supplementi compresi); se una notte non ha il prezzo NR/FL, usa la percentuale delle impostazioni
function planPrice(std,k,ap){var lv=k!=='std'&&SET.live&&ap&&liveFor(ap),f=k==='nr'?'nr':'fl';if(lv&&lv.notti.length&&lv.notti.every(function(x){return x[f]>0&&x.prezzo>0})){var a=0,b=0;lv.notti.forEach(function(x){a+=x[f];b+=x.prezzo});return Math.round(std*a/b)}return Math.round(std*(1+SET.plans[k].pct/100))}
function taxCount(adults,ages){return adults+ages.filter(function(x){return x>SET.tax.age}).length}
function eur(x){return x.toLocaleString(LOC[L],{style:'currency',currency:'EUR',maximumFractionDigits:x%1?2:0})}

/* ================= TESTI ================= */
var LOC={it:'it-IT',en:'en-GB',de:'de-DE',es:'es-ES',fr:'fr-FR',nl:'nl-NL',pl:'pl-PL',cs:'cs-CZ'},L=(document.documentElement.lang||'it').slice(0,2);if(!LOC[L])L='en';
var TX={
it:{vai:'Scegli la tariffa: completerai la prenotazione e il pagamento sul nostro sistema di prenotazione sicuro (Octorate), inserendo di nuovo le date.',checking:'Controllo la disponibilità…',gone:'Ci dispiace: nel frattempo questo appartamento è stato prenotato per le tue date. Scegline un altro qui sotto.',priceChg:'Il prezzo è stato aggiornato in questo momento: controlla il nuovo totale e conferma di nuovo.',liveErr:'Non riusciamo a leggere la disponibilità in questo momento. Riprova tra poco o scrivici.',proto:'Versione di prova: i prezzi base sono simulati e la prenotazione non viene inviata.',hello:'Prenota il tuo soggiorno',helloS:'Tra le vigne di Rivoli Veronese, a pochi minuti dal Lago di Garda.',ci:'Arrivo',co:'Partenza',ad:'Adulti',adS:'dai 18 anni',ch:'Bambini',chS:'da 3 a 17 anni',nn:'Neonati',nnS:'fino a 2 anni, culla gratuita',nnMax:'Al massimo 2 neonati per appartamento',age:'Età dei bambini',ospA:'adulti',ospK:'bambini',ospN:'neonati',ospA1:'adulto',ospK1:'bambino',ospN1:'neonato',yrs:'anni',search:'Cerca disponibilità',nights:'notti',night:'notte',
 res:'Appartamenti disponibili',none:'Nessun appartamento disponibile per queste date e questi ospiti. Prova a cambiare date o scrivici.',upTo:'fino a',ppl:'persone',bed0:'Monolocale – zona notte nel soggiorno',bed1:'1 camera da letto separata',bed2:'2 camere da letto separate',cot:'culla gratuita',
 std:'Standard',nr:'Non rimborsabile',flex:'Flessibile',stdC:'Cancellazione gratuita fino a {f} giorni prima dell’arrivo',nrC:'Prezzo più basso, nessun rimborso in caso di cancellazione',flexC:'Cancellazione gratuita fino a {f} giorni prima dell’arrivo',total:'totale',best:'Miglior prezzo',
 back:'← Indietro',sumT:'Riepilogo',stay:'Soggiorno',guests:'Ospiti',rate:'Tariffa',dep:'Caparra da pagare ora',bal:'Saldo',balW:'da pagare in struttura',taxT:'Tassa di soggiorno',taxW:'non inclusa, da pagare in struttura',
 you:'I tuoi dati',fn:'Nome',ln:'Cognome',em:'Email',ph:'Telefono',ctry:'Paese',notes:'Richieste particolari',payT:'Come vuoi pagare la caparra?',bon:'Bonifico',card:'Carta',pp:'PayPal',
 polT:'Condizioni di cancellazione',accept:'Ho letto e accetto le condizioni di prenotazione e l’informativa privacy',book:'Conferma e paga la caparra',doneT:'Prova completata',doneS:'Nella versione finale qui l’ospite paga la caparra e la prenotazione viene creata in Octorate. Questi sono i dati che verrebbero inviati:',again:'Nuova ricerca',
 bonW:'Riceverai le coordinate bancarie via email. La prenotazione è confermata quando riceviamo il bonifico.',
 pStd:'Cancellazione gratuita fino a {f} giorni prima dell’arrivo. Tra {f} e {d} giorni prima tratteniamo la caparra. Con meno di {d} giorni di anticipo è dovuto l’importo totale.',pNr:'Tariffa non rimborsabile: in caso di cancellazione o mancato arrivo è dovuto l’importo totale.',pFlex:'Cancellazione gratuita fino a {f} giorni prima dell’arrivo. Con meno di {f} giorni di anticipo è dovuto l’importo totale.',
 err:'Controlla le date: la partenza deve essere dopo l’arrivo.',inf:'neonati',kids:'bambini 3–6',adults:'adulti'},
en:{vai:'Choose your rate: you’ll complete the booking and payment on our secure booking system (Octorate), entering your dates again.',checking:'Checking availability…',gone:'Sorry: this apartment has just been booked for your dates. Please choose another one below.',priceChg:'The price has just been updated: please check the new total and confirm again.',liveErr:'We cannot check availability right now. Please try again shortly or write to us.',proto:'Test version: base prices are simulated and no booking is sent.',hello:'Book your stay',helloS:'Among the vineyards of Rivoli Veronese, a few minutes from Lake Garda.',ci:'Check‑in',co:'Check‑out',ad:'Adults',adS:'age 18+',ch:'Children',chS:'age 3–17',nn:'Infants',nnS:'up to 2, free cot',nnMax:'Up to 2 infants per apartment',age:'Children’s ages',ospA:'adults',ospK:'children',ospN:'infants',ospA1:'adult',ospK1:'child',ospN1:'infant',yrs:'years',search:'Check availability',nights:'nights',night:'night',
 res:'Available apartments',none:'No apartment is available for these dates and guests. Try other dates or write to us.',upTo:'up to',ppl:'guests',bed0:'Studio – sleeping area in the living room',bed1:'1 separate bedroom',bed2:'2 separate bedrooms',cot:'free cot',
 std:'Standard',nr:'Non‑refundable',flex:'Flexible',stdC:'Free cancellation up to {f} days before arrival',nrC:'Lowest price, no refund if you cancel',flexC:'Free cancellation up to {f} days before arrival',total:'total',best:'Best price',
 back:'← Back',sumT:'Summary',stay:'Stay',guests:'Guests',rate:'Rate',dep:'Deposit to pay now',bal:'Balance',balW:'to pay at the property',taxT:'Tourist tax',taxW:'not included, paid at the property',
 you:'Your details',fn:'First name',ln:'Last name',em:'Email',ph:'Phone',ctry:'Country',notes:'Special requests',payT:'How would you like to pay the deposit?',bon:'Bank transfer',card:'Card',pp:'PayPal',
 polT:'Cancellation policy',accept:'I have read and accept the booking conditions and the privacy policy',book:'Confirm and pay the deposit',doneT:'Test completed',doneS:'In the final version the guest pays the deposit here and the booking is created in Octorate. This is the data that would be sent:',again:'New search',
 bonW:'You’ll receive our bank details by email. The booking is confirmed once we receive the transfer.',
 pStd:'Free cancellation up to {f} days before arrival. Between {f} and {d} days before, the deposit is kept. Less than {d} days before, the full amount is due.',pNr:'Non‑refundable rate: in case of cancellation or no‑show the full amount is due.',pFlex:'Free cancellation up to {f} days before arrival. Less than {f} days before, the full amount is due.',
 err:'Please check the dates: check‑out must be after check‑in.',inf:'infants',kids:'children 3–6',adults:'adults'},
de:{vai:'Wählen Sie Ihren Tarif: Buchung und Zahlung schließen Sie in unserem sicheren Buchungssystem (Octorate) ab, wo Sie die Daten erneut eingeben.',checking:'Verfügbarkeit wird geprüft…',gone:'Leider wurde dieses Apartment gerade für Ihre Daten gebucht. Bitte wählen Sie unten ein anderes.',priceChg:'Der Preis wurde soeben aktualisiert: Bitte prüfen Sie den neuen Gesamtbetrag und bestätigen Sie erneut.',liveErr:'Wir können die Verfügbarkeit gerade nicht abrufen. Bitte später erneut versuchen oder uns schreiben.',proto:'Testversion: Grundpreise sind simuliert, es wird keine Buchung gesendet.',hello:'Buchen Sie Ihren Aufenthalt',helloS:'Zwischen den Weinbergen von Rivoli Veronese, wenige Minuten vom Gardasee.',ci:'Anreise',co:'Abreise',ad:'Erwachsene',adS:'ab 18 Jahren',ch:'Kinder',chS:'3 bis 17 Jahre',nn:'Babys',nnS:'bis 2 Jahre, Babybett gratis',nnMax:'Höchstens 2 Babys pro Apartment',age:'Alter der Kinder',ospA:'Erwachsene',ospK:'Kinder',ospN:'Babys',ospA1:'Erwachsener',ospK1:'Kind',ospN1:'Baby',yrs:'Jahre',search:'Verfügbarkeit prüfen',nights:'Nächte',night:'Nacht',
 res:'Verfügbare Apartments',none:'Für diese Daten und Gäste ist kein Apartment frei. Versuchen Sie andere Daten oder schreiben Sie uns.',upTo:'bis',ppl:'Personen',bed0:'Studio – Schlafbereich im Wohnraum',bed1:'1 separates Schlafzimmer',bed2:'2 separate Schlafzimmer',cot:'Babybett gratis',
 std:'Standard',nr:'Nicht erstattbar',flex:'Flexibel',stdC:'Kostenlose Stornierung bis {f} Tage vor Anreise',nrC:'Günstigster Preis, keine Erstattung bei Stornierung',flexC:'Kostenlose Stornierung bis {f} Tage vor Anreise',total:'gesamt',best:'Bester Preis',
 back:'← Zurück',sumT:'Zusammenfassung',stay:'Aufenthalt',guests:'Gäste',rate:'Tarif',dep:'Anzahlung jetzt',bal:'Restbetrag',balW:'vor Ort zu zahlen',taxT:'Kurtaxe',taxW:'nicht inbegriffen, vor Ort zu zahlen',
 you:'Ihre Daten',fn:'Vorname',ln:'Nachname',em:'E‑Mail',ph:'Telefon',ctry:'Land',notes:'Besondere Wünsche',payT:'Wie möchten Sie die Anzahlung leisten?',bon:'Überweisung',card:'Karte',pp:'PayPal',
 polT:'Stornobedingungen',accept:'Ich habe die Buchungsbedingungen und die Datenschutzerklärung gelesen und akzeptiere sie',book:'Bestätigen und Anzahlung leisten',doneT:'Test abgeschlossen',doneS:'In der finalen Version zahlt der Gast hier die Anzahlung und die Buchung wird in Octorate angelegt. Diese Daten würden gesendet:',again:'Neue Suche',
 bonW:'Sie erhalten unsere Bankdaten per E‑Mail. Die Buchung ist bestätigt, sobald die Überweisung eingegangen ist.',
 pStd:'Kostenlose Stornierung bis {f} Tage vor Anreise. Zwischen {f} und {d} Tagen vorher behalten wir die Anzahlung ein. Weniger als {d} Tage vorher ist der Gesamtbetrag fällig.',pNr:'Nicht erstattbarer Tarif: Bei Stornierung oder Nichtanreise ist der Gesamtbetrag fällig.',pFlex:'Kostenlose Stornierung bis {f} Tage vor Anreise. Weniger als {f} Tage vorher ist der Gesamtbetrag fällig.',
 err:'Bitte prüfen Sie die Daten: Die Abreise muss nach der Anreise liegen.',inf:'Babys',kids:'Kinder 3–6',adults:'Erwachsene'}
,es:{vai:'Elige la tarifa: completarás la reserva y el pago en nuestro sistema de reservas seguro (Octorate), introduciendo de nuevo las fechas.',checking:'Comprobando la disponibilidad…',gone:'Lo sentimos: mientras tanto este apartamento ha sido reservado para tus fechas. Elige otro aquí abajo.',priceChg:'El precio se acaba de actualizar: revisa el nuevo total y confirma de nuevo.',liveErr:'No podemos consultar la disponibilidad en este momento. Inténtalo de nuevo en un rato o escríbenos.',proto:'Versión de prueba: los precios base son simulados y la reserva no se envía.',hello:'Reserva tu estancia',helloS:'Entre los viñedos de Rivoli Veronese, a pocos minutos del lago de Garda.',ci:'Llegada',co:'Salida',ad:'Adultos',adS:'desde 18 años',ch:'Niños',chS:'de 3 a 17 años',nn:'Bebés',nnS:'hasta 2 años, cuna gratuita',nnMax:'Como máximo 2 bebés por apartamento',age:'Edad de los niños',ospA:'adultos',ospK:'niños',ospN:'bebés',ospA1:'adulto',ospK1:'niño',ospN1:'bebé',yrs:'años',search:'Buscar disponibilidad',nights:'noches',night:'noche',
 res:'Apartamentos disponibles',none:'No hay apartamentos disponibles para estas fechas y estos huéspedes. Prueba a cambiar las fechas o escríbenos.',upTo:'hasta',ppl:'personas',bed0:'Estudio – zona de noche en el salón',bed1:'1 dormitorio independiente',bed2:'2 dormitorios independientes',cot:'cuna gratuita',
 std:'Estándar',nr:'No reembolsable',flex:'Flexible',stdC:'Cancelación gratuita hasta {f} días antes de la llegada',nrC:'Precio más bajo, sin reembolso en caso de cancelación',flexC:'Cancelación gratuita hasta {f} días antes de la llegada',total:'total',best:'Mejor precio',
 back:'← Volver',sumT:'Resumen',stay:'Estancia',guests:'Huéspedes',rate:'Tarifa',dep:'Señal a pagar ahora',bal:'Resto',balW:'a pagar en el alojamiento',taxT:'Tasa turística',taxW:'no incluida, a pagar en el alojamiento',
 you:'Tus datos',fn:'Nombre',ln:'Apellidos',em:'Email',ph:'Teléfono',ctry:'País',notes:'Peticiones especiales',payT:'¿Cómo quieres pagar la señal?',bon:'Transferencia',card:'Tarjeta',pp:'PayPal',
 polT:'Condiciones de cancelación',accept:'He leído y acepto las condiciones de reserva y la política de privacidad',book:'Confirmar y pagar la señal',doneT:'Prueba completada',doneS:'En la versión final aquí el huésped paga la señal y la reserva se crea en Octorate. Estos son los datos que se enviarían:',again:'Nueva búsqueda',
 bonW:'Recibirás los datos bancarios por email. La reserva se confirma cuando recibimos la transferencia.',
 pStd:'Cancelación gratuita hasta {f} días antes de la llegada. Entre {f} y {d} días antes retenemos la señal. Con menos de {d} días de antelación se debe el importe total.',pNr:'Tarifa no reembolsable: en caso de cancelación o no presentación se debe el importe total.',pFlex:'Cancelación gratuita hasta {f} días antes de la llegada. Con menos de {f} días de antelación se debe el importe total.',
 err:'Revisa las fechas: la salida debe ser posterior a la llegada.',inf:'bebés',kids:'niños 3–6',adults:'adultos'}
,fr:{vai:'Choisissez votre tarif : vous finaliserez la réservation et le paiement sur notre système de réservation sécurisé (Octorate), en saisissant à nouveau vos dates.',checking:'Vérification de la disponibilité…',gone:'Désolés : entre-temps cet appartement a été réservé pour vos dates. Choisissez-en un autre ci-dessous.',priceChg:'Le prix vient d’être mis à jour : vérifiez le nouveau total et confirmez à nouveau.',liveErr:'Nous ne pouvons pas consulter la disponibilité pour le moment. Réessayez dans un instant ou écrivez-nous.',proto:'Version d’essai : les prix de base sont simulés et la réservation n’est pas envoyée.',hello:'Réservez votre séjour',helloS:'Au milieu des vignes de Rivoli Veronese, à quelques minutes du lac de Garde.',ci:'Arrivée',co:'Départ',ad:'Adultes',adS:'à partir de 18 ans',ch:'Enfants',chS:'de 3 à 17 ans',nn:'Bébés',nnS:'jusqu’à 2 ans, lit bébé gratuit',nnMax:'2 bébés maximum par appartement',age:'Âge des enfants',ospA:'adultes',ospK:'enfants',ospN:'bébés',ospA1:'adulte',ospK1:'enfant',ospN1:'bébé',yrs:'ans',search:'Rechercher',nights:'nuits',night:'nuit',
 res:'Appartements disponibles',none:'Aucun appartement disponible pour ces dates et ces personnes. Essayez d’autres dates ou écrivez-nous.',upTo:'jusqu’à',ppl:'personnes',bed0:'Studio – coin nuit dans le séjour',bed1:'1 chambre séparée',bed2:'2 chambres séparées',cot:'lit bébé gratuit',
 std:'Standard',nr:'Non remboursable',flex:'Flexible',stdC:'Annulation gratuite jusqu’à {f} jours avant l’arrivée',nrC:'Prix le plus bas, aucun remboursement en cas d’annulation',flexC:'Annulation gratuite jusqu’à {f} jours avant l’arrivée',total:'total',best:'Meilleur prix',
 back:'← Retour',sumT:'Récapitulatif',stay:'Séjour',guests:'Personnes',rate:'Tarif',dep:'Acompte à payer maintenant',bal:'Solde',balW:'à payer sur place',taxT:'Taxe de séjour',taxW:'non incluse, à payer sur place',
 you:'Vos coordonnées',fn:'Prénom',ln:'Nom',em:'E-mail',ph:'Téléphone',ctry:'Pays',notes:'Demandes particulières',payT:'Comment souhaitez-vous payer l’acompte ?',bon:'Virement',card:'Carte',pp:'PayPal',
 polT:'Conditions d’annulation',accept:'J’ai lu et j’accepte les conditions de réservation et la politique de confidentialité',book:'Confirmer et payer l’acompte',doneT:'Essai terminé',doneS:'Dans la version finale, l’hôte paie ici l’acompte et la réservation est créée dans Octorate. Voici les données qui seraient envoyées :',again:'Nouvelle recherche',
 bonW:'Vous recevrez nos coordonnées bancaires par e-mail. La réservation est confirmée à réception du virement.',
 pStd:'Annulation gratuite jusqu’à {f} jours avant l’arrivée. Entre {f} et {d} jours avant, nous conservons l’acompte. À moins de {d} jours, le montant total est dû.',pNr:'Tarif non remboursable : en cas d’annulation ou de non-présentation, le montant total est dû.',pFlex:'Annulation gratuite jusqu’à {f} jours avant l’arrivée. À moins de {f} jours, le montant total est dû.',
 err:'Vérifiez les dates : le départ doit être après l’arrivée.',inf:'bébés',kids:'enfants 3–6',adults:'adultes'}
,nl:{vai:'Kies uw tarief: u rondt de boeking en betaling af in ons beveiligde boekingssysteem (Octorate), waar u de data opnieuw invoert.',checking:'Beschikbaarheid controleren…',gone:'Helaas: dit appartement is intussen voor uw data geboekt. Kies hieronder een ander.',priceChg:'De prijs is zojuist bijgewerkt: controleer het nieuwe totaal en bevestig opnieuw.',liveErr:'We kunnen de beschikbaarheid nu niet opvragen. Probeer het zo opnieuw of schrijf ons.',proto:'Testversie: de basisprijzen zijn gesimuleerd en de boeking wordt niet verzonden.',hello:'Boek uw verblijf',helloS:'Tussen de wijngaarden van Rivoli Veronese, op een paar minuten van het Gardameer.',ci:'Aankomst',co:'Vertrek',ad:'Volwassenen',adS:'vanaf 18 jaar',ch:'Kinderen',chS:'van 3 tot 17 jaar',nn:'Baby’s',nnS:'tot 2 jaar, gratis babybedje',nnMax:'Maximaal 2 baby’s per appartement',age:'Leeftijd van de kinderen',ospA:'volwassenen',ospK:'kinderen',ospN:'baby’s',ospA1:'volwassene',ospK1:'kind',ospN1:'baby',yrs:'jaar',search:'Zoek beschikbaarheid',nights:'nachten',night:'nacht',
 res:'Beschikbare appartementen',none:'Geen appartement beschikbaar voor deze data en gasten. Probeer andere data of schrijf ons.',upTo:'tot',ppl:'personen',bed0:'Studio – slaapgedeelte in de woonkamer',bed1:'1 aparte slaapkamer',bed2:'2 aparte slaapkamers',cot:'gratis babybedje',
 std:'Standaard',nr:'Niet-restitueerbaar',flex:'Flexibel',stdC:'Gratis annuleren tot {f} dagen voor aankomst',nrC:'Laagste prijs, geen terugbetaling bij annulering',flexC:'Gratis annuleren tot {f} dagen voor aankomst',total:'totaal',best:'Beste prijs',
 back:'← Terug',sumT:'Overzicht',stay:'Verblijf',guests:'Gasten',rate:'Tarief',dep:'Aanbetaling nu',bal:'Restbedrag',balW:'te betalen ter plaatse',taxT:'Toeristenbelasting',taxW:'niet inbegrepen, te betalen ter plaatse',
 you:'Uw gegevens',fn:'Voornaam',ln:'Achternaam',em:'E-mail',ph:'Telefoon',ctry:'Land',notes:'Speciale wensen',payT:'Hoe wilt u de aanbetaling betalen?',bon:'Overschrijving',card:'Kaart',pp:'PayPal',
 polT:'Annuleringsvoorwaarden',accept:'Ik heb de boekingsvoorwaarden en het privacybeleid gelezen en ga ermee akkoord',book:'Bevestig en betaal de aanbetaling',doneT:'Test voltooid',doneS:'In de definitieve versie betaalt de gast hier de aanbetaling en wordt de boeking in Octorate aangemaakt. Dit zijn de gegevens die zouden worden verzonden:',again:'Nieuwe zoekopdracht',
 bonW:'U ontvangt onze bankgegevens per e-mail. De boeking is bevestigd zodra we de overschrijving ontvangen.',
 pStd:'Gratis annuleren tot {f} dagen voor aankomst. Tussen {f} en {d} dagen ervoor houden we de aanbetaling in. Bij minder dan {d} dagen is het volledige bedrag verschuldigd.',pNr:'Niet-restitueerbaar tarief: bij annulering of niet verschijnen is het volledige bedrag verschuldigd.',pFlex:'Gratis annuleren tot {f} dagen voor aankomst. Bij minder dan {f} dagen is het volledige bedrag verschuldigd.',
 err:'Controleer de data: het vertrek moet na de aankomst liggen.',inf:'baby’s',kids:'kinderen 3–6',adults:'volwassenen'}
,pl:{vai:'Wybierz taryfę: rezerwację i płatność dokończysz w naszym bezpiecznym systemie rezerwacji (Octorate), wpisując ponownie daty.',checking:'Sprawdzamy dostępność…',gone:'Przykro nam: w międzyczasie ten apartament został zarezerwowany na Twoje daty. Wybierz inny poniżej.',priceChg:'Cena właśnie się zmieniła: sprawdź nową sumę i potwierdź ponownie.',liveErr:'Nie możemy teraz sprawdzić dostępności. Spróbuj za chwilę albo napisz do nas.',proto:'Wersja testowa: ceny bazowe są symulowane, a rezerwacja nie jest wysyłana.',hello:'Zarezerwuj pobyt',helloS:'Wśród winnic Rivoli Veronese, kilka minut od jeziora Garda.',ci:'Przyjazd',co:'Wyjazd',ad:'Dorośli',adS:'od 18 lat',ch:'Dzieci',chS:'od 3 do 17 lat',nn:'Niemowlęta',nnS:'do 2 lat, łóżeczko gratis',nnMax:'Maksymalnie 2 niemowlęta na apartament',age:'Wiek dzieci',ospA:'dorosłych',ospK:'dzieci',ospN:'niemowląt',ospA1:'dorosły',ospK1:'dziecko',ospN1:'niemowlę',yrs:'lat',search:'Sprawdź dostępność',nights:'nocy',night:'noc',
 res:'Dostępne apartamenty',none:'Brak wolnych apartamentów w tych datach dla tylu gości. Zmień daty albo napisz do nas.',upTo:'do',ppl:'osób',bed0:'Studio – część sypialna w salonie',bed1:'1 osobna sypialnia',bed2:'2 osobne sypialnie',cot:'łóżeczko gratis',
 std:'Standard',nr:'Bezzwrotna',flex:'Elastyczna',stdC:'Bezpłatne anulowanie do {f} dni przed przyjazdem',nrC:'Najniższa cena, brak zwrotu w razie anulowania',flexC:'Bezpłatne anulowanie do {f} dni przed przyjazdem',total:'razem',best:'Najlepsza cena',
 back:'← Wstecz',sumT:'Podsumowanie',stay:'Pobyt',guests:'Goście',rate:'Taryfa',dep:'Zaliczka do zapłaty teraz',bal:'Pozostała kwota',balW:'płatna na miejscu',taxT:'Opłata turystyczna',taxW:'niewliczona, płatna na miejscu',
 you:'Twoje dane',fn:'Imię',ln:'Nazwisko',em:'E-mail',ph:'Telefon',ctry:'Kraj',notes:'Specjalne życzenia',payT:'Jak chcesz zapłacić zaliczkę?',bon:'Przelew',card:'Karta',pp:'PayPal',
 polT:'Warunki anulowania',accept:'Przeczytałem/am i akceptuję warunki rezerwacji oraz politykę prywatności',book:'Potwierdź i zapłać zaliczkę',doneT:'Test zakończony',doneS:'W wersji końcowej gość płaci tu zaliczkę, a rezerwacja jest tworzona w Octorate. Oto dane, które zostałyby wysłane:',again:'Nowe wyszukiwanie',
 bonW:'Dane do przelewu otrzymasz e-mailem. Rezerwacja jest potwierdzona po otrzymaniu przelewu.',
 pStd:'Bezpłatne anulowanie do {f} dni przed przyjazdem. Między {f} a {d} dniami przed przyjazdem zatrzymujemy zaliczkę. Przy mniej niż {d} dniach należna jest cała kwota.',pNr:'Taryfa bezzwrotna: w razie anulowania lub nieprzyjazdu należna jest cała kwota.',pFlex:'Bezpłatne anulowanie do {f} dni przed przyjazdem. Przy mniej niż {f} dniach należna jest cała kwota.',
 err:'Sprawdź daty: wyjazd musi być po przyjeździe.',inf:'niemowląt',kids:'dzieci 3–6',adults:'dorosłych'}
,cs:{vai:'Vyberte sazbu: rezervaci a platbu dokončíte v našem zabezpečeném rezervačním systému (Octorate), kde znovu zadáte termín.',checking:'Ověřujeme dostupnost…',gone:'Je nám líto: mezitím byl tento apartmán ve vašem termínu rezervován. Vyberte si jiný níže.',priceChg:'Cena se právě změnila: zkontrolujte novou částku a potvrďte znovu.',liveErr:'Dostupnost teď nemůžeme načíst. Zkuste to za chvíli nebo nám napište.',proto:'Zkušební verze: základní ceny jsou simulované a rezervace se neodesílá.',hello:'Rezervujte si pobyt',helloS:'Mezi vinicemi Rivoli Veronese, pár minut od jezera Garda.',ci:'Příjezd',co:'Odjezd',ad:'Dospělí',adS:'od 18 let',ch:'Děti',chS:'od 3 do 17 let',nn:'Miminka',nnS:'do 2 let, postýlka zdarma',nnMax:'Nejvýše 2 miminka na apartmán',age:'Věk dětí',ospA:'dospělí',ospK:'děti',ospN:'miminka',ospA1:'dospělý',ospK1:'dítě',ospN1:'miminko',yrs:'let',search:'Hledat dostupnost',nights:'nocí',night:'noc',
 res:'Volné apartmány',none:'Pro tento termín a počet hostů není volný žádný apartmán. Zkuste jiný termín nebo nám napište.',upTo:'až',ppl:'osob',bed0:'Studio – spaní v obývacím pokoji',bed1:'1 samostatná ložnice',bed2:'2 samostatné ložnice',cot:'postýlka zdarma',
 std:'Standard',nr:'Nevratná',flex:'Flexibilní',stdC:'Bezplatné storno do {f} dnů před příjezdem',nrC:'Nejnižší cena, při zrušení bez vrácení peněz',flexC:'Bezplatné storno do {f} dnů před příjezdem',total:'celkem',best:'Nejlepší cena',
 back:'← Zpět',sumT:'Shrnutí',stay:'Pobyt',guests:'Hosté',rate:'Sazba',dep:'Záloha k zaplacení nyní',bal:'Doplatek',balW:'platí se na místě',taxT:'Pobytová taxa',taxW:'není v ceně, platí se na místě',
 you:'Vaše údaje',fn:'Jméno',ln:'Příjmení',em:'E-mail',ph:'Telefon',ctry:'Země',notes:'Zvláštní přání',payT:'Jak chcete zaplatit zálohu?',bon:'Bankovní převod',card:'Karta',pp:'PayPal',
 polT:'Storno podmínky',accept:'Přečetl/a jsem si rezervační podmínky a zásady ochrany osobních údajů a souhlasím s nimi',book:'Potvrdit a zaplatit zálohu',doneT:'Test dokončen',doneS:'Ve finální verzi zde host zaplatí zálohu a rezervace se vytvoří v Octorate. Toto jsou údaje, které by se odeslaly:',again:'Nové hledání',
 bonW:'Bankovní spojení vám pošleme e-mailem. Rezervace je potvrzena po přijetí platby.',
 pStd:'Bezplatné storno do {f} dnů před příjezdem. Mezi {f} a {d} dny před příjezdem si ponecháváme zálohu. Při méně než {d} dnech se platí celá částka.',pNr:'Nevratná sazba: při zrušení nebo nedostavení se platí celá částka.',pFlex:'Bezplatné storno do {f} dnů před příjezdem. Při méně než {f} dnech se platí celá částka.',
 err:'Zkontrolujte termín: odjezd musí být po příjezdu.',inf:'miminka',kids:'děti 3–6',adults:'dospělí'}};
function t(k){return(TX[L][k]||k).replace(/\{f\}/g,SET.cancel.std.free).replace(/\{d\}/g,SET.cancel.std.dep)}
function tf(k){return TX[L][k].replace(/\{f\}/g,SET.cancel.flex.free)}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function fd(d){return new Date(d+'T12:00:00Z').toLocaleDateString(LOC[L],{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})}

/* ================= ICONE ================= */
function svg(i){return'<svg viewBox="0 0 64 64" fill="none" stroke-linecap="round" stroke-linejoin="round">'+i+'</svg>'}
function aptIcon(bed){var b='#7a5a3a';var room='<path d="M6 56V26L32 8l26 18v30z" fill="#fffdf8" stroke="'+b+'" stroke-width="2.5"/>';
 var bedS=function(x,y){return'<rect x="'+x+'" y="'+y+'" width="16" height="9" rx="2" fill="#f6e3d8" stroke="'+b+'" stroke-width="2"/><rect x="'+x+'" y="'+(y-4)+'" width="6" height="5" rx="1.5" fill="#fff" stroke="'+b+'" stroke-width="1.6"/>'};
 if(bed==0)return svg(room+bedS(14,40)+'<rect x="36" y="38" width="16" height="11" rx="3" fill="#e8efdf" stroke="#3f6b3a" stroke-width="2"/>');
 if(bed==1)return svg(room+'<path d="M32 28v28" stroke="'+b+'" stroke-width="2"/>'+bedS(12,42)+'<rect x="38" y="40" width="14" height="10" rx="3" fill="#e8efdf" stroke="#3f6b3a" stroke-width="2"/>');
 return svg(room+'<path d="M22 30v26M42 30v26" stroke="'+b+'" stroke-width="2"/>'+bedS(5,44).replace(/width="16"/,'width="14"')+bedS(45,44).replace(/width="16"/,'width="12"')+'<rect x="25" y="42" width="14" height="9" rx="3" fill="#e8efdf" stroke="#3f6b3a" stroke-width="2"/>')}

/* ================= STATO E RENDER ================= */
var today=new Date().toISOString().slice(0,10);
var S={step:'search',ci:addDays(today,30),co:addDays(today,33),ad:2,ages:[],sel:null,pay:'carta',f:{}};
var ICO_OSP={
 a:'<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="6.5" r="3.2"/><path d="M5.5 21v-3.5a6.5 6.5 0 0 1 13 0V21"/></svg>',
 k:'<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="2.7"/><path d="M7.5 21v-2.5a4.5 4.5 0 0 1 9 0V21"/><path d="M9.6 7.2c.6-1.4 1.4-2.2 2.4-2.2s1.8.8 2.4 2.2"/></svg>',
 n:'<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10h13a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z"/><path d="M16 10V5.5A2.5 2.5 0 0 1 18.5 3H20"/><circle cx="7" cy="19" r="1.8"/><circle cx="14" cy="19" r="1.8"/><path d="M3 10a6 6 0 0 1 8-5.6V10"/></svg>'};
function nKids(){return S.ages.filter(function(x){return x>=SET.kidMin}).length}
function nInf(){return S.ages.filter(function(x){return x<SET.kidMin}).length}
function ospiti(){var r=[['a',S.ad,'ospA'],['k',nKids(),'ospK'],['n',nInf(),'ospN']].filter(function(x){return x[1]>0}).map(function(x){return[x[0],x[1],x[2]+(x[1]==1?'1':'')]});
 return'<span class="osp" aria-label="'+r.map(function(x){return x[1]+' '+t(x[2])}).join(', ')+'">'+r.map(function(x){return'<span class="osp-'+x[0]+'" title="'+x[1]+' '+t(x[2])+'">'+ICO_OSP[x[0]]+'<b>'+x[1]+'</b><i>'+t(x[2])+'</i></span>'}).join('')+'</span>'}
function guestsTxt(o){var p=[o.a+' '+t('adults')];if(o.k)p.push(o.k+' '+t('kids'));if(o.inf)p.push(o.inf+' '+t('inf'));return p.join(', ')}
function render(){
 var pb=document.getElementById('proto');pb.hidden=!!SET.live;pb.textContent=t('proto');
 var a=document.getElementById('app');
 if(S.step==='search'||S.step==='results'){
  var ageSel=S.ages.map(function(v,i){if(v<SET.kidMin)return'';var o='';for(var y=SET.kidMin;y<=17;y++)o+='<option value="'+y+'"'+(y==v?' selected':'')+'>'+y+' '+t('yrs')+'</option>';return'<select data-age="'+i+'" aria-label="'+t('age')+'">'+o+'</select>'}).join('');
  var h='<div class="card hero">'+
   '<div class="f"><label>'+t('ci')+'<input type="date" id="ci" value="'+S.ci+'" min="'+today+'"></label><label>'+t('co')+'<input type="date" id="co" value="'+S.co+'" min="'+addDays(S.ci,1)+'"></label></div>'+
   '<div class="card" style="margin:12px 0 10px;padding:6px 14px">'+
   '<div class="cnt"><span class="cnt-ico">'+ICO_OSP.a+'</span><div><b>'+t('ad')+'</b><small>'+t('adS')+'</small></div><div class="stp"><button id="a-" aria-label="−">−</button><span>'+S.ad+'</span><button id="a+" aria-label="+">+</button></div></div>'+
   '<div class="cnt"><span class="cnt-ico">'+ICO_OSP.k+'</span><div><b>'+t('ch')+'</b><small>'+t('chS')+'</small></div><div class="stp"><button id="k-" aria-label="−">−</button><span>'+nKids()+'</span><button id="k+" aria-label="+">+</button></div></div>'+
   (nKids()?'<div style="padding:0 0 10px"><small class="mut">'+t('age')+'</small><div class="ages">'+ageSel+'</div></div>':'')+
   '<div class="cnt"><span class="cnt-ico">'+ICO_OSP.n+'</span><div><b>'+t('nn')+'</b><small>'+t('nnS')+'</small></div><div class="stp"><button id="n-" aria-label="−">−</button><span>'+nInf()+'</span><button id="n+" aria-label="+">+</button></div></div>'+
   '</div><button class="btn" id="go">'+t('search')+'</button><p id="er" style="color:#9c2f22;margin:8px 0 0"></p></div>';
  if(S.step==='results')h+=results();
  a.innerHTML=h;
  var ci=document.getElementById('ci'),co=document.getElementById('co');
  ci.onchange=function(){S.ci=ci.value;if(S.co<=S.ci)S.co=addDays(S.ci,1);S.step='search';render()};
  co.onchange=function(){S.co=co.value;S.step='search';render()};
  document.getElementById('a-').disabled=S.ad<=1;
  document.getElementById('a-').onclick=function(){S.ad--;S.step='search';render()};
  document.getElementById('a+').onclick=function(){if(S.ad<6){S.ad++;S.step='search';render()}};
  var togli=function(kid){for(var i=S.ages.length-1;i>=0;i--)if((S.ages[i]>=SET.kidMin)===kid){S.ages.splice(i,1);return}};
  document.getElementById('k-').disabled=!nKids();
  document.getElementById('k-').onclick=function(){togli(true);S.step='search';render()};
  document.getElementById('k+').onclick=function(){if(nKids()<6){S.ages.push(Math.max(4,SET.kidMin));S.step='search';render()}};
  document.getElementById('n-').disabled=!nInf();
  document.getElementById('n-').onclick=function(){togli(false);S.step='search';render()};
  document.getElementById('n+').disabled=nInf()>=SET.maxInfants;
  document.getElementById('n+').onclick=function(){if(nInf()<SET.maxInfants){S.ages.push(1);S.step='search';render()}};
  [].forEach.call(a.querySelectorAll('[data-age]'),function(s){s.onchange=function(){S.ages[+s.getAttribute('data-age')]=+s.value;S.step='search';render()}});
  document.getElementById('go').onclick=function(){if(nights(S.ci,S.co)<1){document.getElementById('er').textContent=t('err');return}if(SET.live){var g=document.getElementById('go');g.disabled=true;g.textContent='…';be({azione:'cerca',checkin:S.ci,checkout:S.co}).then(function(j){LIVE=j;S.step='results';render();setTimeout(function(){var r=document.getElementById('res');if(r)r.scrollIntoView({behavior:'smooth'})},50)},function(e){g.disabled=false;g.textContent=t('search');document.getElementById('er').textContent=t('liveErr')});return}S.step='results';render();setTimeout(function(){var r=document.getElementById('res');if(r)r.scrollIntoView({behavior:'smooth'})},50)};
  [].forEach.call(a.querySelectorAll('.gal'),function(g){var c=document.getElementById('gc'+g.id.slice(3));g.onscroll=function(){c.textContent=Math.round(g.scrollLeft/g.clientWidth)+1}});
  [].forEach.call(a.querySelectorAll('.gal img'),function(im){im.onclick=function(){lb(+im.getAttribute('data-g'),+im.getAttribute('data-j'))}});
  [].forEach.call(a.querySelectorAll('[data-pick]'),function(b){b.onclick=function(){if(SET.redirect){window.location.href=SET.redirect;return}var p=b.getAttribute('data-pick').split('|');S.sel={i:+p[0],plan:p[1]};S.verified=false;S.vmsg='';S.step='book';render();window.scrollTo(0,0)}});
  return}
 if(S.step==='book'){a.innerHTML=bookPage();bindBook();return}
 if(S.step==='done'){a.innerHTML='<div class="card hero"><h2>'+t('doneT')+'</h2><p>'+t('doneS')+'</p><pre style="white-space:pre-wrap;font-size:12.5px;background:#fff;border-radius:12px;padding:12px;overflow:auto">'+esc(JSON.stringify(S.payload,null,2))+'</pre><button class="btn sec" id="again">'+t('again')+'</button></div>';
  document.getElementById('again').onclick=function(){S.step='search';render()};return}
}
function results(){
 var o=occupancy(S.ad,S.ages),n=nights(S.ci,S.co);
 var list=SET.apts.map(function(ap,i){return{ap:ap,i:i}}).filter(function(x){return x.ap.on&&x.ap.cap>=o.persons&&o.inf<=SET.maxInfants&&(SET.live?!!(liveFor(x.ap)&&liveFor(x.ap).libero):mockAvailable(x.i,S.ci))});
 var h='<div id="res">'+(S.vmsg&&S.step==='results'?'<p class="note" style="margin-top:16px">'+S.vmsg+'</p>':'')+'<h3 style="margin-top:20px">'+t('res')+' · '+n+' '+(n==1?t('night'):t('nights'))+'</h3><p class="osp-riga">'+ospiti()+'</p>'+(SET.redirect?'<p class="note">'+t('vai')+'</p>':'');
 if(!list.length)return h+'<div class="card"><p class="mut" style="margin:0">'+t('none')+'</p></div></div>';
 h+='<div class="bk-apts">'+list.map(function(x){var q=quote(x.ap,S.ci,S.co,o);
  var plans=['nr','std','flex'].filter(function(k){return SET.plans[k].on});
  return'<div class="ap">'+gallery(x.ap,x.i)+'<div class="hd"><div><b>'+esc(x.ap.n)+'</b><span>'+t('upTo')+' '+x.ap.cap+' '+t('ppl')+', '+t('bed'+x.ap.bed)+(INFO[x.i]?', '+esc(INFO[x.i].piano):'')+(o.inf?', '+t('cot'):'')+'</span>'+(INFO[x.i]?'<ul class="bk-letti">'+INFO[x.i].letti.map(function(l){return'<li>'+(window.ICONE_LETTI&&ICONE_LETTI[l.k]||'')+'<span>'+esc(l.t)+'</span></li>'}).join('')+'</ul>':'')+'</div></div><div class="plans">'+
   plans.map(function(k){var p=planPrice(q.std,k,x.ap);return'<button class="pl" data-pick="'+x.i+'|'+k+'"><div class="tx"><b>'+t(k)+(k==='nr'?'<span class="tag g">'+t('best')+'</span>':'')+'</b><small>'+(k==='std'?t('stdC'):k==='nr'?t('nrC'):tf('flexC'))+'</small></div><div class="pr"><b>'+eur(p)+'</b><small>'+t('total')+' · '+eur(Math.round(p/n))+'/'+t('night')+'</small></div></button>'}).join('')+'</div></div>'}).join('')+'</div></div>';
 return h}
function calc(){var ap=SET.apts[S.sel.i],o=occupancy(S.ad,S.ages),q=quote(ap,S.ci,S.co,o),tot=planPrice(q.std,S.sel.plan,ap),dep=Math.round(tot*SET.deposit)/100,tc=taxCount(S.ad,S.ages);
 return{ap:ap,o:o,q:q,tot:tot,dep:dep,bal:Math.round((tot-dep)*100)/100,tax:tc*q.n*SET.tax.eur,tc:tc}}
function bookPage(){var c=calc(),pk=S.sel.plan,f=S.f;
 var pol=pk==='std'?t('pStd'):pk==='nr'?t('pNr'):tf('pFlex');
 var pays=[['carta',t('card')],['paypal',t('pp')]].filter(function(p){return SET.pay[p[0]]});
 if(!SET.pay[S.pay]&&pays.length)S.pay=pays[0][0];
 return'<button class="back" id="bk">'+t('back')+'</button><div class="card"><h3>'+t('sumT')+'</h3><div class="sum">'+
  '<div><span>'+esc(c.ap.n)+'</span><span>'+t('bed'+c.ap.bed)+'</span></div>'+
  '<div><span>'+t('stay')+'</span><span>'+fd(S.ci)+' → '+fd(S.co)+' · '+c.q.n+' '+(c.q.n==1?t('night'):t('nights'))+'</span></div>'+
  '<div><span>'+t('guests')+'</span><span>'+ospiti()+'</span></div>'+
  '<div><span>'+t('rate')+'</span><span>'+t(pk)+'</span></div>'+
  '<div class="tot"><span>'+t('total')+'</span><span>'+eur(c.tot)+'</span></div>'+
  '<div class="dep"><span>'+t('dep')+' ('+SET.deposit+'%)</span><span>'+eur(c.dep)+'</span></div>'+
  '<div><span>'+t('bal')+' <small class="mut">'+t('balW')+'</small></span><span>'+eur(c.bal)+'</span></div>'+
  '<div class="mut"><span>'+t('taxT')+' <small>('+t('taxW')+')</small></span><span>'+eur(c.tax)+'</span></div></div></div>'+
  '<div class="card"><h3>'+t('polT')+'</h3><p style="margin:0">'+pol+'</p></div>'+
  '<div class="card"><h3>'+t('you')+'</h3><div class="f"><label>'+t('fn')+'<input id="fn" value="'+esc(f.fn)+'" autocomplete="given-name"></label><label>'+t('ln')+'<input id="ln" value="'+esc(f.ln)+'" autocomplete="family-name"></label>'+
  '<label>'+t('em')+'<input id="em" type="email" value="'+esc(f.em)+'" autocomplete="email"></label><label>'+t('ph')+'<input id="ph" type="tel" value="'+esc(f.ph)+'" autocomplete="tel"></label>'+
  '<label>'+t('ctry')+'<input id="ctry" value="'+esc(f.ctry)+'" autocomplete="country-name"></label></div><label style="display:block;margin-top:10px;font-size:14px;font-weight:600;color:var(--mut)">'+t('notes')+'<textarea id="nt">'+esc(f.nt)+'</textarea></label></div>'+
  '<div class="card"><h3>'+t('payT')+'</h3><div class="pay">'+pays.map(function(p){return'<button data-pay="'+p[0]+'" class="'+(S.pay===p[0]?'on':'')+'">'+p[1]+'</button>'}).join('')+'</div>'+'</div>'+
  '<label style="display:flex;gap:10px;align-items:flex-start;margin:10px 2px 14px"><input type="checkbox" id="acc" style="width:22px;height:22px;flex:0 0 22px"'+(f.acc?' checked':'')+'><span>'+t('accept')+'</span></label>'+
  (S.vmsg?'<p class="note" style="margin:0 0 10px">'+S.vmsg+'</p>':'')+'<p id="bkerr" style="color:#9c2f22;margin:0 0 8px"></p><button class="btn" id="bookb">'+t('book')+' · '+eur(c.dep)+'</button>'}
function bindBook(){
 var keep=function(){['fn','ln','em','ph','ctry','nt'].forEach(function(k){S.f[k]=document.getElementById(k).value});S.f.acc=document.getElementById('acc').checked};
 document.getElementById('bk').onclick=function(){keep();S.step='results';render()};
 [].forEach.call(document.querySelectorAll('[data-pay]'),function(b){b.onclick=function(){keep();S.pay=b.getAttribute('data-pay');render()}});
 var acc=document.getElementById('acc'),bb=document.getElementById('bookb');
 var chk=function(){keep();bb.disabled=!(S.f.acc&&S.f.fn&&S.f.ln&&/@/.test(S.f.em||''))};
 ['fn','ln','em','ph','ctry','nt'].forEach(function(k){document.getElementById(k).oninput=chk});acc.onchange=chk;chk();
 bb.onclick=function(){keep();
  if(SET.live&&!S.verified){var ap=SET.apts[S.sel.i],lv=liveFor(ap);bb.disabled=true;bb.textContent=t('checking');
   be({azione:'verifica',apt:lv&&lv.id,checkin:S.ci,checkout:S.co}).then(function(j){
     if(!j.libero){S.vmsg=t('gone');S.step='results';S.verified=false;render();return}
     var old=calc().tot;lv.notti=j.notti;var nw=calc().tot;S.verified=true;
     if(Math.round(nw)!==Math.round(old)){S.vmsg=t('priceChg');render();window.scrollTo(0,0)}else bb.onclick()},
    function(e){bb.disabled=false;bb.textContent=t('book');document.getElementById('bkerr').textContent=t('liveErr')});return}
  S.verified=false;var c=calc();
  /* Dati che la versione finale manderà a Octorate (POST /rest/v1/reservation/{accommodation}) */
  S.payload={checkin:S.ci,checkout:S.co,apartment:c.ap.n,ratePlan:S.sel.plan,totalGuest:c.o.a+c.o.k,totalChildren:c.o.k+S.ages.filter(function(x){return x>SET.kidMax}).length,totalInfants:c.o.inf,
   childrenAges:S.ages,roomGross:c.tot,totalPaid:c.dep,deposit:c.dep,paymentMethod:S.pay,cityTaxAtProperty:c.tax,
   guest:{firstName:S.f.fn,lastName:S.f.ln,email:S.f.em,phone:S.f.ph,country:S.f.ctry},notes:S.f.nt,nightly:c.q.rows.map(function(r){return{date:r.d,base:r.b,occupancyPrice:r.v}})};
  S.step='done';render();window.scrollTo(0,0)}}

/* ================= PANNELLO IMPOSTAZIONI ================= */
function admin(){var b=document.getElementById('admbox');var num=function(id,v,w){return'<input id="'+id+'" type="number" step="any" value="'+v+'" style="width:'+(w||90)+'px">'};
 b.innerHTML='<h2>Impostazioni prenotazioni</h2><p class="mut">Nella versione finale queste impostazioni saranno nel gestionale e salvate su Supabase. In questa prova restano solo in questo browser.</p>'+
 '<div class="card"><h3>Supplementi per persona (€/notte)</h3><p class="mut" style="margin-top:0">La standard rate vale per 2 persone. Un ospite singolo paga la standard rate.</p><div class="f three">'+
 ['3ª','4ª','5ª','6ª'].map(function(l,i){return'<label>'+l+' persona'+num('s'+i,SET.sup[i])+'</label>'}).join('')+'</div></div>'+
 '<div class="card"><h3>Bambini</h3><div class="f three"><label>Gratis e fuori capienza fino a (anni)'+num('kmin',SET.kidMin-1)+'</label><label>Sconto fino a (anni)'+num('kmax',SET.kidMax)+'</label><label>Sconto per bambino (€/notte)'+num('kd',SET.kidDisc)+'</label><label>Neonati max per appartamento'+num('mi',SET.maxInfants)+'</label></div></div>'+
 '<div class="card"><h3>Tariffe</h3><table><tr><th>Tariffa</th><th>Attiva</th><th>% sulla standard</th><th>Cancellazione</th></tr>'+
 '<tr><td>Standard</td><td><input type="checkbox" id="p_std"'+(SET.plans.std.on?' checked':'')+'></td><td>0%</td><td>gratis fino a '+num('cf',SET.cancel.std.free,60)+' gg; caparra trattenuta fino a '+num('cd',SET.cancel.std.dep,60)+' gg; poi totale</td></tr>'+
 '<tr><td colspan="4" class="mut">Con Octorate collegato i prezzi Non rimborsabile e Flessibile arrivano dalle tariffe NR e FL di Octorate; le percentuali servono solo se una tariffa manca.</td></tr>'+'<tr><td>Non rimborsabile</td><td><input type="checkbox" id="p_nr"'+(SET.plans.nr.on?' checked':'')+'></td><td>'+num('pnr',SET.plans.nr.pct,70)+'</td><td>nessun rimborso</td></tr>'+
 '<tr><td>Flessibile</td><td><input type="checkbox" id="p_flex"'+(SET.plans.flex.on?' checked':'')+'></td><td>'+num('pfl',SET.plans.flex.pct,70)+'</td><td>gratis fino a '+num('ff',SET.cancel.flex.free,60)+' gg; poi totale</td></tr></table></div>'+
 '<div class="card"><h3>Caparra, pagamenti e tassa di soggiorno</h3><div class="f three"><label>Caparra %'+num('dep',SET.deposit)+'</label><label>Tassa €/persona/notte'+num('tx',SET.tax.eur)+'</label><label>Tassa per età oltre (anni)'+num('ta',SET.tax.age)+'</label></div>'+
 '<p style="margin:10px 0 0">'+['carta','paypal'].map(function(k){return'<label style="margin-right:14px"><input type="checkbox" id="pay_'+k+'"'+(SET.pay[k]?' checked':'')+'> '+(k==='carta'?'Carta (Stripe)':'PayPal')+'</label>'}).join('')+'</p></div>'+
 '<div class="card"><h3>Collegamento Octorate</h3><p class="mut" style="margin-top:0">Prezzi base: salvati da Octorate una volta al giorno. Disponibilità: calendari iCal letti al momento della ricerca. Alla conferma: 1 controllo diretto su Octorate. Sola lettura: nessuna prenotazione viene creata.</p><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="lv"'+(SET.live?' checked':'')+' style="width:20px;height:20px"> Usa prezzi e disponibilità reali di Octorate</label><div class="f" style="margin-top:10px"><label>Nome della funzione Supabase<input id="fnn" value="'+esc(SET.fn||'booking-engine')+'"></label><label>&nbsp;<button class="btn sec" id="lvt" type="button" style="padding:10px">Prova collegamento</button></label></div><p id="lvo" class="mut" style="margin:8px 0 0"></p></div>'+
 '<div class="card"><h3>Appartamenti</h3><table><tr><th>Nome</th><th>Max persone</th><th>Camere separate</th><th>In vendita</th></tr>'+
 SET.apts.map(function(a,i){return'<tr><td><input id="an'+i+'" value="'+esc(a.n)+'"></td><td>'+num('ac'+i,a.cap,70)+'</td><td><select id="ab'+i+'"><option value="0"'+(a.bed==0?' selected':'')+'>nessuna</option><option value="1"'+(a.bed==1?' selected':'')+'>1</option><option value="2"'+(a.bed==2?' selected':'')+'>2</option></select></td><td><input type="checkbox" id="ao'+i+'"'+(a.on?' checked':'')+'></td></tr>'}).join('')+'</table></div>'+
 '<div style="display:flex;gap:10px"><button class="btn" id="asv">Salva</button><button class="btn sec" id="acl">Chiudi</button></div><p style="text-align:center"><button class="back" id="ars">Ripristina valori iniziali</button></p>';
 var v=function(id){return+document.getElementById(id).value},c=function(id){return document.getElementById(id).checked};
 document.getElementById('lvt').onclick=function(){var o=document.getElementById('lvo');SET.fn=document.getElementById('fnn').value.trim()||'booking-engine';o.textContent='Collegamento in corso…';
  be({azione:'prodotti'}).then(function(j){var ab=j.appartamenti||[],ok=ab.filter(function(a){return a.prodotto});
   o.innerHTML='Collegato. Prezzi aggiornati: '+(j.prezziAggiornati?new Date(j.prezziAggiornati).toLocaleString('it-IT'):'<b>non ancora</b> (parte ogni mattina, o subito dal gestionale)')+'<br>Abbinati a Octorate: '+ok.length+' su '+ab.length+'<br>'+ab.map(function(a){return esc(a.nome)+' → '+(a.prodotto?esc(a.prodottoNome||('id '+a.prodotto)):'<b style="color:#9c2f22">non abbinato</b>')}).join('<br>')},
  function(e){o.textContent='Non riesco a collegarmi: '+e.message}) };
 document.getElementById('acl').onclick=function(){document.getElementById('adm').classList.remove('on')};
 document.getElementById('ars').onclick=function(){SET=JSON.parse(JSON.stringify(DEF));save();admin();render()};
 document.getElementById('asv').onclick=function(){SET.sup=[v('s0'),v('s1'),v('s2'),v('s3')];SET.kidMin=v('kmin')+1;SET.kidMax=v('kmax');SET.kidDisc=v('kd');SET.maxInfants=v('mi');
  SET.plans.std.on=c('p_std');SET.plans.nr.on=c('p_nr');SET.plans.flex.on=c('p_flex');SET.plans.nr.pct=v('pnr');SET.plans.flex.pct=v('pfl');
  SET.cancel.std.free=v('cf');SET.cancel.std.dep=v('cd');SET.cancel.flex.free=v('ff');SET.deposit=v('dep');SET.tax.eur=v('tx');SET.tax.age=v('ta');
  ['carta','paypal'].forEach(function(k){SET.pay[k]=c('pay_'+k)});
  SET.apts.forEach(function(a,i){a.n=document.getElementById('an'+i).value;a.cap=v('ac'+i);a.bed=v('ab'+i);a.on=c('ao'+i)});SET.live=c('lv');SET.fn=document.getElementById('fnn').value.trim()||'booking-engine';LIVE=null;
  save();document.getElementById('adm').classList.remove('on');render()}}
function lb(i,j){var ap=SET.apts[i],k=slug(ap.n),n=FOTO[k],d=document.getElementById('lb');
 var show=function(){var ord=(INFO[i]&&INFO[i].ordine)||[],jn=ord[j]||(j+1);var im=d.querySelector('img'),base=PFX+'foto/'+k+'/'+(jn<10?'0':'')+jn;im.onerror=function(){im.onerror=null;im.src=base+'_s.jpg'};im.src=base+'.jpg';d.querySelector('span').textContent=ap.n+' · '+(j+1)+'/'+n};
 d.classList.add('on');show();d.querySelector('.lp').onclick=function(e){e.stopPropagation();j=(j-1+n)%n;show()};d.querySelector('.ln').onclick=function(e){e.stopPropagation();j=(j+1)%n;show()};d.onclick=function(){d.classList.remove('on')}}
var gear=document.getElementById('gear');if(/[?&]impostazioni/.test(location.search)){gear.hidden=false;gear.onclick=function(){admin();document.getElementById('adm').classList.add('on')}}
/* dati arrivati dalla ricerca nella home */
(function(){var q=new URLSearchParams(location.search),ci=q.get('arrivo'),co=q.get('partenza'),ad=+q.get('adulti'),eta=q.getAll('eta').map(Number).filter(function(x){return x>=0&&x<=17});
 if(ci&&/^\d{4}-\d{2}-\d{2}$/.test(ci)&&ci>=today){S.ci=ci;S.co=co&&co>ci?co:addDays(ci,1)}
 if(ad>=1&&ad<=6)S.ad=ad;if(eta.length)S.ages=eta.slice(0,6);
 var ap=q.get('apt');if(ap)S.want=ap;
 if(ci&&co){S.go=true}})();
render();if(S.go){var g=document.getElementById('go');if(g)g.click()}
