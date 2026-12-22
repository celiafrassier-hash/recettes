import { describe, expect, it } from 'vitest';
import { fautes, ignorer, proposer } from '../src/lib/fautes';

describe('fautes de frappe', () => {
  it.each([['tomtae', 'tomate'], ['couregttes', 'courgettes'], ['oigon', 'oignon'], ['Carote', 'Carotte'], ['parmessan', 'parmesan'], ['crèem', 'crème'], ['tomat', 'tomate'], ['mélagner', 'mélanger'], ['pendnat', 'pendant']])('%s → %s', (mot, bon) => expect(proposer(mot)).toBe(bon));
  it.each(['Boursin', 'Skyr', 'Kiri', 'Philadelphia', 'œufs', 'échalotes', 'echalote', 'petites', 'cuillères', 'chicken', 'gnocchis', 'poireaux', 'nouveaux', 'surgelées', 'pimentée', 'pignon', 'comme', 'mélangeant', 'enfournez', 'saladier', 'refroidir', 'répartir', 'revenir', 'tartinade', 'gratin', 'terrine', 'saison'])('%s : rien', (mot) => expect(proposer(mot)).toBeUndefined());
  it('donne la place du mot dans le texte', () => expect(fautes('200 g de riz\n3 tomtaes')).toEqual([{ debut: 15, mot: 'tomtaes', bon: 'tomates' }]));
  it('« Ignorer » enlève le soulignement', () => {
    ignorer('Fromgi');
    expect(fautes('1 fromgi')).toEqual([]);
  });
});
