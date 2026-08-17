/** IATA (2-char, public-facing) → ICAO (3-char, used by OpenSky callsigns). */
export const IATA_TO_ICAO_AIRLINE = {
  AA:'AAL', UA:'UAL', DL:'DAL', WN:'SWA', B6:'JBU', AS:'ASA',
  NK:'NKS', F9:'FFT', G4:'GJS', SY:'SCX', VX:'VRD', HA:'HAL',
  BA:'BAW', LH:'DLH', AF:'AFR', KL:'KLM', IB:'IBE', AZ:'AZA',
  EK:'UAE', QR:'QTR', EY:'ETD', TK:'THY', SQ:'SIA', CX:'CPA',
  JL:'JAL', NH:'ANA', KE:'KAL', OZ:'AAR', CA:'CCA', MU:'CES',
  AI:'AIC', AC:'ACA', WS:'WJA', QF:'QFA', NZ:'ANZ', VA:'VOZ',
  LA:'LAN', AM:'AMX', CM:'CMP', AV:'AVA', LX:'SWR', OS:'AUA',
  SK:'SAS', AY:'FIN', TP:'TAP', U2:'EZY', FR:'RYR', VY:'VLG',
  W6:'WZZ', PC:'PGT', XQ:'SXS', S7:'SBI', SU:'AFL',
};

export const AIRLINE_NAMES = {
  AAL:'American Airlines', UAL:'United Airlines', DAL:'Delta Air Lines',
  SWA:'Southwest Airlines', JBU:'JetBlue Airways', ASA:'Alaska Airlines',
  BAW:'British Airways', DLH:'Lufthansa', AFR:'Air France', KLM:'KLM',
  UAE:'Emirates', QTR:'Qatar Airways', ETD:'Etihad Airways',
  THY:'Turkish Airlines', SIA:'Singapore Airlines', CPA:'Cathay Pacific',
  JAL:'Japan Airlines', ANA:'ANA', KAL:'Korean Air', AAR:'Asiana Airlines',
  CCA:'Air China', CES:'China Eastern', AIC:'Air India',
  ACA:'Air Canada', WJA:'WestJet', QFA:'Qantas', ANZ:'Air New Zealand',
  EZY:'easyJet', RYR:'Ryanair', VLG:'Vueling', WZZ:'Wizz Air',
};
