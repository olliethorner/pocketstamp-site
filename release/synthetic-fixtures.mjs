// Permanent public contract fixtures: generated identities, metrics and raster
// marks only. No merchant records, downloaded logos or review captures are used.
import {deflateSync} from 'node:zlib';
export const merchants=[
  {id:'test-bakery',name:'Example Bakery',industry:'cafe',count:9,reward:'Free Coffee',paper:'#f5e8e0',ink:'#402b27'},
  {id:'test-cafe',name:'Example Café',industry:'cafe',count:6,reward:'Free coffee',paper:'#edf0df',ink:'#35442e'},
  {id:'beauty',name:'Example Beauty',industry:'beauty',count:4,reward:'50% off your next treatment',paper:'#f7e8ec',ink:'#482331'},
  {id:'food',name:'Example Kitchen',industry:'food',count:6,reward:'A free sandwich',paper:'#fff0dc',ink:'#4c2815'},
  {id:'pets',name:'Example Pet Care',industry:'pets',count:5,reward:'£10 off your next groom',paper:'#eaf2e8',ink:'#264832'},
];
export function dashboardFixture(){
  const day=n=>new Date(Date.UTC(2030,5,n)).toISOString(),asOf=day(8),timezone='Europe/London';
  const buckets=Array.from({length:7},(_,i)=>({from:day(i+1),to:day(i+2),partial:false,values:{stamps:10+i,new:1,active:6+i,returning:3+i,rewards:i%2}}));
  const report={version:1,timezone,asOf};
  const delivery={failed:0,delivery_unknown:0,partially_delivered:0};
  return {
    '/api/auth/me':{merchantContext:{merchantId:'synthetic-merchant',merchantName:'Example Business',locationId:'synthetic-location',locationName:'Example location',role:'owner',operatingCountry:'GB',merchantTimezone:timezone,locationTimezone:timezone,merchantUserId:'synthetic-owner'},user:{name:'Example Owner',email:'owner@example.invalid'}},
    '/api/merchant/activation':{activation:{merchantId:'synthetic-merchant',locationId:'synthetic-location',legacy:true,ready:false,cohortEligible:false,activeOwner:true,assets:[]}},
    '/api/merchant/analytics':{report:{...report,grain:'day',range:{key:'last30',from:day(1),to:day(8),partial:false,comparison:'previous'},totals:{active:40,stamps:91,new:7,returning:42,rewards:3},previous:{stamps:70},buckets}},
    '/api/merchant/analytics/history':{report:{...report,history:{currentCustomers:50,stamps:100,rewards:10,reminders:20},coverage:Object.fromEntries(['stamps','rewards','reminders'].map(k=>[k,{from:day(1),status:'recorded',completeSinceInception:false}])),issues:{unlinked_undos:0,unlinked_scanner:0}}},
    '/api/merchant/analytics/activity':{report:{...report,events:['stamps','new','rewards'].map((kind,i)=>({id:`synthetic-event-${i}`,customer_id:`synthetic-customer-${i}`,kind,name:`Example Customer ${i+1}`,units:1,at:day(7)}))}},
    '/api/merchant/reminders/summary':{summary:{sentThisMonth:20,automatedRemindersSentThisMonth:20,scheduled:3,scheduledReminderDeliveries:3,failed:0,deliveryUnknown:0,partiallyDelivered:0,reporting:{version:1,period:{timezone,start:day(1),end:day(30),asOf},thisMonth:{...delivery,suppressed:0,skipped:0},beforeThisMonth:{...delivery},retrying:0}},recent:[]},
    '/api/merchant/scanner/launch-options':{devices:[]},
    '/api/merchant/campaigns':{campaigns:[]},
    '/api/merchant/reporting/customers':{report:{version:1,timezone,customerTotals:{current:0},customers:[],pagination:{page:1,pageSize:10,total:0,totalPages:1}}},
    '/api/merchant/subscription':{subscription:{available:true,subscriptionId:'synthetic-subscription',currency:'gbp',amount:2500,cadence:'monthly',status:'active',currentPeriodEnd:1900000000,canCancel:true}},
    '/api/merchant/scanner/device':{paired:false},
    '/api/merchant/counter-devices':{locations:[{id:'synthetic-location',name:'Example location'}],devices:[]},
    '/api/merchant/customer-setup/retention':{settings:{revision:'synthetic-revision',operatingCountry:'GB',timezone,location:{configured:false},walletUpdates:'current',birthdayRewardsEnabled:false,programReward:'Free Coffee',reminderProfile:{industry:'cafe',expectedReturnDays:3}}},
    '/api/merchant/activity':{activity:[],pagination:{page:1,pageSize:10,total:0,totalPages:1}},
    '/api/merchant/dashboard/summary':{summary:{totalCustomers:0,totalStamps:0,totalRewards:0},birthdayRewardsEnabled:false},
  };
}
function crc32(bytes){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function chunk(type,data){const name=Buffer.from(type),length=Buffer.alloc(4),crc=Buffer.alloc(4);length.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([name,data])));return Buffer.concat([length,name,data,crc]);}
export function logoBytes(id){
  const index=merchants.findIndex(f=>f.id===id);if(index<0)throw new Error('Unknown synthetic fixture');
  const width=index===1?192:96,height=index===1?48:96;
  const raw=Buffer.alloc(height*(1+width*4)),ink=[[64,43,39],[53,68,46],[72,35,49],[76,40,21],[38,72,50]][index];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const at=y*(1+width*4)+1+x*4,inside=(x-width/2)**2/(width*.38)**2+(y-height/2)**2/(height*.38)**2<1;
    const stripe=Math.abs(x/width-y/height)<.08;
    const rgb=stripe?[230,215,166]:ink;raw.set(inside?[...rgb,255]:[255,255,255,index%2?0:255],at);
  }
  const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
