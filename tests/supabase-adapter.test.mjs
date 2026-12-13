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
