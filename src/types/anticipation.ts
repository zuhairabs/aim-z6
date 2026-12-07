export interface AnticipationProduct {
  id: number;
  name: string;
  code: string;
  opening: number;
}

export interface AnticipationRow extends AnticipationProduct {
  received: number;
  issued: number;
  anticipated: number;
  notes: string;
}

