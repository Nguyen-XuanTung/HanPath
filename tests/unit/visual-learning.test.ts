import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { choicesFor, visuals } from '../../src/domain/visualLearning'
import { photos } from '../../src/domain/visualLearning/photos'
import { PictureDictionary, VocabularyVisual, HanziComponents, PicturePractice } from '../../src/ui/components/visualLearning'

describe('curated visual learning', () => {
  it('matches actual vocabulary identities and levels without silently accepting legacy images', () => {
    const vocab = JSON.parse(readFileSync('public/data/vocab/hsk-all.json','utf8')) as {id:string;simplified:string;hskLevel:number}[]
    for(const w of [...visuals,...photos]){
      expect(vocab.find(x=>x.id===w.id)).toMatchObject({simplified:w.zh,hskLevel:w.level})
    }
    expect(renderToStaticMarkup(createElement(VocabularyVisual,{level:1,vocabId:'missing'}))).toBe('')
    expect(renderToStaticMarkup(createElement(VocabularyVisual,{level:1,vocabId:'v-9'}))).toContain('<svg')
  })
  it('keeps the chosen photo files and rights metadata paired', () => {
    const manifest=JSON.parse(readFileSync('public/data/asset-manifest.json','utf8')) as {path:string;sha256:string;author:string;license:string;sourceUrl:string}[]
    for(const photo of photos){expect(manifest.find(x=>x.path===photo.path)).toMatchObject({sha256:createHash('sha256').update(readFileSync('public'+photo.path)).digest('hex'),author:photo.author,license:photo.license,sourceUrl:photo.sourceUrl})}
  })
  it('selects three unique answer options and uses the requested lesson targets',()=>{
    const a=visuals[0]!
    expect(new Set(choicesFor(a,visuals).map(x=>x.id)).size).toBe(3)
    expect(choicesFor(a,visuals)).toContain(a)
    expect(renderToStaticMarkup(createElement(PicturePractice,{level:1,vocabIds:['missing']}))).toContain('chưa đủ')
    expect(renderToStaticMarkup(createElement(PicturePractice,{level:a.level,vocabIds:[a.id]}))).toContain(a.zh)
  })
  it('renders a topic chooser and preserves the distinction between structure and scholarly etymology',()=>{
    expect(renderToStaticMarkup(createElement(PictureDictionary))).toContain('Bàn ăn')
    expect(renderToStaticMarkup(createElement(HanziComponents,{entry:{char:'妈',components:[{char:'女',role:'semantic'},{char:'马',role:'phonetic'}]}}))).toContain('Gợi âm')
    expect(renderToStaticMarkup(createElement(HanziComponents,{entry:{char:'一'}}))).toBe('')
  })
})