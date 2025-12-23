
export interface Occurrence {
  id: string;
  ciodsNumber: string;
  posto: string;
  matricula: string;
  nomeVitima: string;
  idade: number | string;
  sexo: 'Masculino' | 'Feminino' | 'Outro';
  telefone: string;
  coordenadas: string;
  timestamp: string;
}

export interface User {
  email: string;
  isLoggedIn: boolean;
}

export type ViewState = 'list' | 'create' | 'edit' | 'stats';
