import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanPayload,createEntityAdapter } from '../src/api/entity-adapter.js';
import { validateSupabaseConfig } from '../src/lib/supabase-config.js';
test('browser configuration rejects service-role and secret keys',()=>{
 const url='https://example.supabase.co';
 assert.equal(validateSupabaseConfig(url,'sb_publishable_example'),'');
 assert.ok(validateSupabaseConfig(url,'sb_secret_example'));
 const jwt=role=>'x.'+btoa(JSON.stringify({role}))+'.x';
 assert.equal(validateSupabaseConfig(url,jwt('anon')),'');
 assert.ok(validateSupabaseConfig(url,jwt('service_role')));
 assert.ok(validateSupabaseConfig('http://public.example.com','sb_publishable_example'));
});
test('payload normalization does not permit forged ownership or contact linkage',()=>{
 assert.deepEqual(cleanPayload('Note',{title:'A',notebook_id:'',created_by_id:'other',id:'forged',deleted_at:''}),{title:'A',notebook_id:null,deleted_at:null});
 assert.deepEqual(cleanPayload('TeamMember',{name:'B',user_id:'victim',invite_code:'fake'}),{name:'B'});
 assert.throws(()=>cleanPayload('Unknown',{}));
});
test('invalid entities and sort fields are rejected before any network call',async()=>{
 const client={from(){throw new Error('Unexpected query');}};
 assert.throws(()=>createEntityAdapter(client,'Unknown'));
 await assert.rejects(()=>createEntityAdapter(client,'Note').list('title;drop table notes'),/thứ tự/);
});
test('filters accept only whitelisted equality columns and sort fields',async()=>{
 const client={from(){throw new Error('Unexpected query');}};
 const adapter=createEntityAdapter(client,'CustomerInteraction');
 await assert.rejects(()=>adapter.filter({created_by_id:'x'}),/bộ lọc/);
 await assert.rejects(()=>adapter.filter({}),/bộ lọc/);
 await assert.rejects(()=>adapter.filter({customer_id:'a',kind:'b'}),/bộ lọc/);
 await assert.rejects(()=>adapter.filter({customer_id:''}),/bộ lọc/);
 await assert.rejects(()=>adapter.filter({customer_id:'u'},'occurred_at;drop'),/thứ tự/);
 await assert.rejects(()=>adapter.list('occurred_at;drop'),/thứ tự/);
 assert.throws(()=>adapter.subscribe(()=>{},{id:'x'}),/bộ lọc/);
});
test('filter builds an equality query ordered and limited on the server',async()=>{
 const calls=[];
 const chain={select:(...a)=>(calls.push(['select',...a]),chain),eq:(...a)=>(calls.push(['eq',...a]),chain),order:(...a)=>(calls.push(['order',...a]),chain),
  limit:(...a)=>(calls.push(['limit',...a]),chain),then(resolve){resolve({data:[],error:null});}};
 const adapter=createEntityAdapter({from:table=>(calls.push(['from',table]),chain)},'CustomerInteraction');
 assert.deepEqual(await adapter.filter({customer_id:'u'},'-occurred_at',50),[]);
 assert.deepEqual(calls,[['from','customer_interactions'],['select','*'],['eq','customer_id','u'],['order','occurred_at',{ascending:false}],['order','id'],['limit',50]]);
});
