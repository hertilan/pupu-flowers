const rw: Record<string,string> = {
  'All flowers':'Indabo zose', 'Birthdays':'Isabukuru y’amavuko', 'Valentine’s Day':'Umunsi w’abakundana', 'Mother’s Day':'Umunsi w’ababyeyi b’abagore', 'International Women’s Day':'Umunsi mpuzamahanga w’abagore',
  Anniversaries:'Isabukuru y’ubukwe', Weddings:'Ubukwe', 'Gusaba & Gukwa':'Gusaba no gukwa', Graduations:'Gusoza amashuri', 'New babies':'Impinja zavutse', 'Get well':'Kwifuriza gukira', 'Airport & dignitary welcomes':'Kwakira abashyitsi', 'Corporate events':'Ibirori by’ibigo', Kwibuka:'Kwibuka', 'Funeral & sympathy':'Gushyingura no kwihanganisha', Easter:'Pasika', Eid:'Eid', Christmas:'Noheli', 'New Year':'Ubunani',
  REQUESTED:'Ubusabe bwakiriwe',CONFIRMED:'Byemejwe',PREPARING:'Birimo gutegurwa',DISPATCHED:'Byoherejwe',DELIVERED:'Byagejejwe',CANCELLED:'Byahagaritswe',UNPAID:'Bitarishyurwa',PENDING:'Birategerejwe',PAID:'Byishyuwe',FAILED:'Ntibyagenze neza',REFUNDED:'Amafaranga yasubijwe',
};
export function localLabel(value:string,language:'en'|'rw') {return language==='rw' ? rw[value] || value : value;}
