import { forms, type Form, type VerbAnswer, type VerbPrompt, type VerbResult, type VerbRow } from '../shared/verbs';
import { vocabularyForLesson } from './vocabulary';

const rows: Record<string,string> = {
  い:'わいうえおって', き:'かきくけこいて', ぎ:'がぎぐげごいで', し:'さしすせそして',
  ち:'たちつてとって', に:'なにぬねのんで', び:'ばびぶべぼんで', み:'まみむめもんで', り:'らりるれろって',
};
function inflect(masu: string, group: string, kuru: boolean, specialGo: boolean) {
  const stem = masu.slice(0,-2);
  if (kuru) {
    const prefix = stem.slice(0,-1);
    return [masu, ...['くる','こない','きて','きた','こられる','こよう','こい','くるな','くれば']
      .map(x => prefix + (stem.endsWith('来') ? '来' + x.slice(1) : x))];
  }
  if (group === 'Ⅲ') return [masu,...['する','しない','して','した','できる','しよう','しろ','するな','すれば'].map(x => stem.slice(0,-1)+x)];
  if (group === 'Ⅱ') return [masu,stem+'る',stem+'ない',stem+'て',stem+'た',stem+'られる',
    stem+'よう',stem === 'くれ' ? 'くれ' : stem+'ろ',stem+'るな',stem+'れば'];
  const honorific = stem === 'いらっしゃい';
  const base = stem.slice(0,-1);
  const row = rows[honorific ? 'り' : stem.slice(-1)];
  if (!row) throw new Error('Unknown verb ending: '+masu);
  const plain = base+row[2], te = base+(specialGo ? 'って' : row.slice(5));
  return [masu,plain,plain === 'ある' ? 'ない' : base+row[0]+'ない',te,
    te.slice(0,-1)+(te.endsWith('で') ? 'だ' : 'た'),base+row[3]+'る',base+row[4]+'う',
    honorific ? stem : base+row[3],plain+'な',base+row[3]+'ば'];
}

// These textbook senses describe states or events, not deliberate actions.
const states = new Set('あります 分かります かかります すきます 渇きます できます 要ります 役に立ちます 生まれます 足ります 片づきます 違います 見えます 聞こえます 売れます 閉まります 消えます 壊れます 割れます 折れます 破れます 汚れます 付きます 外れます 掛かります 倒れます 燃えます 覚めます 込みます やみます 晴れます 曇ります 続きます 困ります 始まります 見つかります 煮えます たちます 治ります 直ります 咲きます 変わります 交わります'.split(' '));
const prefixes: Record<string,string> = {おなかが:'おなかが',のどが:'のどが',夢を:'ゆめを',目が:'めが',お茶を:'おちゃを',火に:'ひに',無理を:'むりを',そのままに:'そのままに',仲良く:'なかよく',気を:'きを',気が:'きが'};
function buildBank() {
  return Array.from({length:35}, (_,i) => vocabularyForLesson(i+1).words).flat().flatMap(w => {
    const group = w.partOfSpeech.match(/[ⅠⅡⅢ]/)?.[0] ?? (['夢を見ます','目が覚めます','火にかけます'].includes(w.word) ? 'Ⅱ' : w.word === '仲良くします' ? 'Ⅲ' : '');
    if (!group || !w.partOfSpeech.includes('动词') || !w.word.endsWith('ます')) return [];
    const context = w.word.match(/^［.+?］/)?.[0] ?? Object.keys(prefixes).find(p => w.word.startsWith(p)) ?? '';
    const masu = w.word.slice(context.length);
    const reading = w.reading.replace(/^［.+?］/,'').slice(prefixes[context]?.length ?? 0);
    const conjugate = (value:string) => inflect(value, group, masu.endsWith('来ます'), masu.endsWith('行きます'));
    const written = conjugate(masu), kana = conjugate(reading);
    const state = states.has(masu) ||
      ['［雨が］降ります','［ドアが］開きます','［電気が］つきます','［お釣りが］出ます','［車が］動きます','［車が］止まります','［年を］取ります','［子どもが］います'].includes(w.word)
      || (w.lessonId === 33 && masu === '起きます');
    const omitted: Form[] = state ? ['可能形','意向形','命令形','禁止形'] :
      ['無理をします','［ネクタイを］します'].includes(w.word) || ['いらっしゃいます','くれます','疲れます','なります','間に合います','遅れます','当たります'].includes(masu) ? ['可能形'] : [];
    const available = forms.filter(f => !omitted.includes(f));
    return [{id:w.id, meaning:w.meaning, group, written, kana, context, omitted, available}];
  });
}
let bank: ReturnType<typeof buildBank> | undefined;
export function verbBank() { return bank ??= buildBank(); }
export function lookupVerb(row: Pick<VerbRow,'wordId'|'given'>) {
  const verb = verbBank().find(v => v.id === row.wordId);
  if (!verb?.available.includes(row.given)) throw new Error('Invalid verb or form');
  return verb;
}
export function promptFor(row: VerbRow): VerbPrompt {
  const v = lookupVerb(row);
  return {id:row.id, prompt:v.written[forms.indexOf(row.given)], meaning:v.meaning, context:v.context, omitted:v.omitted, local:row.local};
}
const normalize = (s:string) => s.normalize('NFKC').trim().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
export function checkVerb(row: VerbRow, input: VerbAnswer): VerbResult | null {
  const v = lookupVerb(row);
  if (!v.available.includes(input.selected) || v.available.some(f => f !== input.selected && !input.values[f]?.trim())) return null;
  const errors: Form[] = [];
  const expected: VerbResult['expected'] = {};
  for (const f of v.available) {
    const i = forms.indexOf(f);
    expected[f] = v.written[i];
    const value = f === input.selected ? promptFor(row).prompt : input.values[f]!;
    if (![v.written[i],v.kana[i]].some(s => normalize(s) === normalize(value))) errors.push(f);
  }
  return {correct:input.selected === row.given && !errors.length, given:row.given, expected, errors, group:v.group};
}
