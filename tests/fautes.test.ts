import { beforeAll, describe, expect, it } from 'vitest';
import { chargerMots, fautes, ignorer, proposer } from '../src/lib/fautes';

beforeAll(chargerMots);

describe('fautes de frappe', () => {
  it.each([['tomtae', 'tomate'], ['couregttes', 'courgettes'], ['oigon', 'oignon'], ['Carote', 'Carotte'], ['parmessan', 'parmesan'], ['crèem', 'crème'], ['tomat', 'tomate'], ['mélagner', 'mélanger'], ['pendnat', 'pendant'], ['tomatees', 'tomates'], ['carrote', 'carotte'], ['fritess', 'frites'], ['voisime', 'voisine'], ['magnifiqe', 'magnifique']])('%s → %s', (mot, bon) => expect(proposer(mot)).toBe(bon));
  it.each(['Boursin', 'Skyr', 'Kiri', 'Philadelphia', 'œufs', 'échalotes', 'petites', 'cuillères', 'chicken', 'gnocchis', 'poireaux', 'nouveaux', 'surgelées', 'pimentée', 'pignon', 'comme', 'mélangeant', 'enfournez', 'saladier', 'refroidir', 'répartir', 'revenir', 'tartinade', 'gratin', 'terrine', 'saison'])('%s : rien', (mot) => expect(proposer(mot)).toBeUndefined());
  it('donne la place du mot dans le texte', () => expect(fautes('200 g de riz\n3 tomtaes')).toEqual([{ debut: 15, mot: 'tomtaes', bon: 'tomates' }]));
  it('souligne un accent oublié', () => {
    expect(fautes('epinard et legumes').map((f) => f.bon)).toEqual(['épinard', 'légumes']);
    expect(fautes('puree gruyere clementine sesame emince').map((f) => f.bon)).toEqual(['purée', 'gruyère', 'clémentine', 'sésame', 'émincé']);
    expect(proposer('Epinards')).toBe('Épinards');
    expect(proposer('EPINARD')).toBe('ÉPINARD');
  });
  it('mais pas un mot qui existe sans accent, ni « oeufs »', () => expect(fautes('mais une cote de porc, marche, oeufs, sucre, glace, sale, cuire, dans, entre')).toEqual([]));
  it('« Ignorer » enlève le soulignement', () => {
    ignorer('Fromgi');
    expect(fautes('1 fromgi')).toEqual([]);
  });
});
