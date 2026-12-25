import { React } from '../react';
import type { ComponentType, ReactNode } from 'react';
import { H as t } from '../compat/shared.js';
import { useHolidayClock, useReducedMotion } from './HolidayEffects';
import { HOLIDAY_DEFAULTS, recurringDay, holidayDateActive, type HolidaySettings } from './model';
import { ErrorBoundary } from '../components/ErrorBoundary';
import './holidays.css';
const LiveStage=React.lazy(()=>import('../compat/stage.js'));

function AnnualDate({value,fallback,onChange,label}: {value?:string;fallback:string;label:string;onChange:(value:string)=>void}) {
  const day=recurringDay(value,fallback),[month,date]=day.split('-').map(Number);
  const max=new Date(2000,month,0).getDate(),lang=t('ru-RU','en-US');
  return <span className="wi-holiday-date" aria-label={label}>
    <select aria-label={t(`${label}: день`,`${label}: day`)} value={date} onChange={event=>onChange(`${String(month).padStart(2,'0')}-${event.target.value.padStart(2,'0')}`)}>
      {Array.from({length:max},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}
    </select>
    <select aria-label={t(`${label}: месяц`,`${label}: month`)} value={month} onChange={event=>{
      const next=Number(event.target.value),nextDay=Math.min(date,new Date(2000,next,0).getDate());
      onChange(`${String(next).padStart(2,'0')}-${String(nextDay).padStart(2,'0')}`);
    }}>
      {Array.from({length:12},(_,i)=><option key={i} value={i+1}>{new Date(2000,i,1).toLocaleDateString(lang,{month:'short'})}</option>)}
    </select>
  </span>;
}
export function HolidaysSettings({settings,save,Row,Toggle,Choice,Slider}: {
  settings:HolidaySettings & {style?:string;theme?:string;reducedMotion?:string;snowFollowHideApps?:boolean;snowHideForApps?:string[]};save:(patch:Partial<HolidaySettings> & {reducedMotion?:string;snowFollowHideApps?:boolean;snowHideForApps?:string[]})=>void;
  Row:ComponentType<{title:string;hint?:string;stacked?:boolean;children:ReactNode}>;
  Toggle:ComponentType<{value:boolean;onChange:(value:boolean)=>void}>;
  Choice:ComponentType<{value:string;onChange:(value:string)=>void;options:{value:string;label:string}[]}>;
  Slider:ComponentType<{value:number;min:number;max:number;step:number;unit:string;onChange:(value:number)=>void}>;
}) {
  const enabled=settings.snow!=='off';
  const today=useHolidayClock();
  const systemReduced=useReducedMotion();
  const pausedBySystem=systemReduced&&(settings.reducedMotion??'auto')==='auto';
  const hideApps=Array.isArray(settings.snowHideForApps)?settings.snowHideForApps:[];
  const hideAppsKey=hideApps.join(',');
  const [appsDraft,setAppsDraft]=React.useState(()=>hideApps.join(', '));
  React.useEffect(()=>{setAppsDraft(hideApps.join(', '));},[hideAppsKey]);
  const stageSettings=React.useMemo(()=>({...settings,snow:(enabled?'on':'off') as HolidaySettings['snow'],snowScreen:false}),[settings,enabled]);
  const waits=(settings.snow??'auto')==='auto'&&!holidayDateActive(today,settings.snowFrom,settings.snowTo);
  const [fromMonth,fromDay]=recurringDay(settings.snowFrom,HOLIDAY_DEFAULTS.snowFrom).split('-').map(Number);
  const snowDate=new Date(2000,fromMonth-1,fromDay).toLocaleDateString(t('ru-RU','en-US'),{day:'numeric',month:'long'});
  return <div data-holidays-settings className="flex flex-col gap-5">
    <div data-holiday-live-preview className="wi-stage-wrap">
      <ErrorBoundary name="holidays-preview" compact>
        <React.Suspense fallback={<div className="grid h-[180px] place-items-center rounded-2xl bg-[#1c1d22] text-[12px] text-white/50">{t('Загружаю остров…','Loading the island…')}</div>}>
          <LiveStage scene="current" actual live pausable={false} s={stageSettings}/>
        </React.Suspense>
      </ErrorBoundary>
      {waits&&<span data-stage-waits className="absolute right-3 bottom-5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] text-white/75">{t(`На острове — с ${snowDate}`,`On the island from ${snowDate}`)}</span>}
    </div>
    <div className="wi-group-wrap">
      <div className="wi-group-head">
        <h3 className="wi-group-title">{t('Режим и расписание','Mode & schedule')}</h3>
      </div>
      <div className="wi-setting-card">
        <Row title={t('Новый год на острове','New Year on the island')} hint={t('Снег и огоньки в выбранные дни или круглый год.','Snow and lights on selected days or all year round.')} stacked>
          <Choice value={settings.snow??'auto'} onChange={value=>save({snow:value as HolidaySettings['snow']})} options={[{value:'auto',label:t('По датам','By dates')},{value:'on',label:t('Всегда','Always')},{value:'off',label:t('Нет','Off')}]}/>
        </Row>
        {(settings.snow??'auto')==='auto'&&<Row title={t('Когда идёт снег','When it snows')} hint={t('Каждый год, оба дня включительно.','Every year, including both days.')} stacked>
          <div className="wi-holiday-dates" data-snow-dates>
            <span>{t('с','from')}</span><AnnualDate label={t('Начало','Start')} value={settings.snowFrom} fallback={HOLIDAY_DEFAULTS.snowFrom} onChange={snowFrom=>save({snowFrom})}/>
            <span>{t('по','to')}</span><AnnualDate label={t('Конец','End')} value={settings.snowTo} fallback={HOLIDAY_DEFAULTS.snowTo} onChange={snowTo=>save({snowTo})}/>
          </div>
        </Row>}
        {waits&&<div data-snow-waits className="flex items-center gap-3 px-4 py-3">
          <p className="min-w-0 flex-1 text-[12px] leading-relaxed text-white/55">{t(`Снег начнётся ${snowDate}. Вверху — предварительный просмотр.`,`Snow starts on ${snowDate}. The image above is a preview.`)}</p>
          <button data-snow-now onClick={()=>save({snow:'on'})} className="press h-8 shrink-0 rounded-full bg-white/10 px-3 text-[12px] text-white hover:bg-white/15">{t('Включить сейчас','Turn on now')}</button>
        </div>}
      </div>
    </div>
    {enabled&&<div className="wi-group-wrap">
      <div className="wi-group-head">
        <h3 className="wi-group-title">{t('Эффекты на острове и экране','Island & screen effects')}</h3>
      </div>
      <div className="wi-setting-card">
        <Row title={t('Снег из-под острова','Snow beneath the island')} hint={t('Снежинки падают вниз и тают у нижнего края.','Flakes fall down and fade at the bottom.')}><Toggle value={settings.snowFall!==false} onChange={snowFall=>save({snowFall})}/></Row>
        <Row title={t('Шапка снега на острове','A cap of snow on the island')} hint={settings.style==='capsule'?t('Сугробы растягиваются с пилюлей, сужение стряхивает снег с краёв.','Drifts stretch with the pill; narrowing sheds snow from the edges.'):t('Появится в стиле «Капсула».','Available with the Capsule style.')}><Toggle value={settings.snowCap!==false} onChange={snowCap=>save({snowCap})}/></Row>
        <Row title={t('Гирлянда','Garland')} hint={t('Огоньки по краю острова. Режим «Под музыку» следует за звуком.','Lights along the edge. With the music follows the audio.')} stacked>
          <Choice value={settings.garland??'off'} onChange={value=>save({garland:value as HolidaySettings['garland']})} options={[{value:'off',label:t('Нет','Off')},{value:'blink',label:t('Мигает','Twinkles')},{value:'wave',label:t('Волна','Wave')},{value:'music',label:t('Под музыку','With the music')}]}/>
        </Row>
        <Row title={t('Сколько снега','How much snow')} hint={t('100% — обычный снег, 300% — метель.','100% is normal snowfall; 300% is a blizzard.')} stacked><Slider value={settings.snowAmount??100} min={25} max={300} step={25} unit="%" onChange={snowAmount=>save({snowAmount})}/></Row>
        <Row title={t('Снег по всему экрану','Snow over the whole screen')} hint={t('Поверх окон, с пропуском щелчков. Исчезает над программой на весь экран.','Above windows, with clicks passing through. Hidden while an app is fullscreen.')}><Toggle value={settings.snowScreen===true} onChange={snowScreen=>save({snowScreen})}/></Row>
        <Row title={t('Прятать снег в скрытых приложениях','Hide snow for hidden apps')} hint={t('Не показывать снег поверх программ из списка «Скрывать остров».','Pause screen snow over apps in your Hide Island list.')}><Toggle value={settings.snowFollowHideApps!==false} onChange={snowFollowHideApps=>save({snowFollowHideApps})}/></Row>
        <Row title={t('Исключения снега (процессы)','Snow app exceptions')} hint={t('Список .exe через запятую, например: cs2.exe, blender.exe','Comma-separated .exe names, e.g. cs2.exe, blender.exe')} stacked>
          <input
            type="text"
            value={appsDraft}
            placeholder="cs2.exe, blender.exe"
            onChange={event=>setAppsDraft(event.target.value)}
            onBlur={()=>save({snowHideForApps:appsDraft.split(',').map(s=>s.trim()).filter(Boolean)})}
            onKeyDown={event=>{if(event.key==='Enter')event.currentTarget.blur();}}
            className="h-8 w-full rounded-lg bg-white/8 px-3 text-[12px] text-white placeholder:text-white/35 outline-none focus:ring-1 focus:ring-white/30"
          />
        </Row>
      </div>
    </div>}
    {pausedBySystem&&<div data-reduced-motion-banner className="flex items-center gap-3 rounded-2xl bg-amber-400/10 px-4 py-3 ring-1 ring-amber-300/25">
      <p className="min-w-0 flex-1 text-[12px] leading-relaxed text-amber-100/90">{t('В Windows отключены эффекты анимации — из-за этого снег и гирлянда сейчас на паузе.','Windows animation effects are turned off, so snow and garland animations are paused.')}</p>
      <button onClick={()=>save({reducedMotion:'full'})} className="press h-8 shrink-0 rounded-full bg-white px-3 text-[12px] font-semibold text-black hover:bg-white/90">{t('Включить анимацию для острова','Enable animation for Island')}</button>
    </div>}
  </div>;
}
