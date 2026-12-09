import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const source=readFileSync(new URL('../src/components/Community.jsx',import.meta.url),'utf8')
const style=readFileSync(new URL('../src/components/community-formwerk.css',import.meta.url),'utf8')
test('FORMWERK social entry focuses the feed without removing existing actions',()=>{
 assert.match(source,/<details ref=\{composerPanel\} className="community-formwerk-compose">/)
 assert.match(source,/<summary><PenLine [^>]+\/><strong>Nytt innlegg<\/strong>/)
 assert.doesNotMatch(source,/<details[^>]*\sopen(?:\s|=|>)/)
 assert.match(source,/<form className="community-compose" onSubmit=\{publish\}>/)
 assert.match(source,/type="button" className="secondary-button community-formwerk-file" onClick=\{\(\)=>fileInput.current\?\.click\(\)\}/)
 assert.match(source,/<summary className="community-comment-title">/)
 assert.match(source,/<form className="community-reply" onSubmit=\{e=>\{e.preventDefault\(\);comment\(post\)\}\}>/)
 assert.match(source,/\(post.author_id===profile.id\|\|staff\)/)
 assert.match(source,/\(c.author_id===profile.id\|\|staff\)/)
 assert.match(style,/min-height:44px/)
})
