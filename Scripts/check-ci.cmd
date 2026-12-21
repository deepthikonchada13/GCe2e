@echo off
rem Lists the tests the way CI loads them (test-data folder, CI mode) without running anything
set CI=true
set TEST_DATA_DIR=test-data
call node_modules\.bin\playwright.cmd test --list > ci-list-log.txt 2>&1
node -e "const p=require('path');const fs=require('fs');process.env.TEST_DATA_DIR='test-data';const d=p.resolve(process.cwd(),'test-data');const need=['GMB','SM','Videos','ImagesVC','PreCAREDIAGNOSTICS.png','mapped-feeds-template.xlsx','video-schedule-template.xlsx','Paediatrics/janamashtami_pediatrics.jpg','Excel/doctormergetemplate1.xlsx'];fs.appendFileSync('ci-list-log.txt','\nDATA CHECK:\n'+need.map(n=>(fs.existsSync(p.join(d,n))?'ok      ':'MISSING ')+n).join('\n'))"
