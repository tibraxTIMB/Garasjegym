import zipfile
from openpyxl import load_workbook
p='/tmp/exportwerk.xlsx'
with zipfile.ZipFile(p) as z: assert z.testzip() is None
w=load_workbook(p)
assert w.sheetnames==['Dashboard','Oktlogg','Settlogg','Styrke','Belastning','Datakvalitet','Lister']
assert len(w['Dashboard']._charts)==2
assert len(w['Dashboard'].data_validations.dataValidation)==2
assert w['Oktlogg']['C2'].value=='=1+1' and w['Oktlogg']['C2'].data_type=='s'
assert w['Settlogg']['G2'].value==5 and w['Settlogg']['H2'].value==20
assert w['Settlogg']['G3'].value==0 and w['Settlogg']['H3'].value is None
assert w['Settlogg']['K2'].data_type=='f'
assert w['Dashboard']['B7'].value.startswith('=COUNTIFS(')
assert '"<="&$B$4' in w['Dashboard']['B7'].value
assert w['Belastning']['D2'].data_type=='f'
assert w['Oktlogg'].auto_filter.ref
print('EXPORTWERK XLSX verified: native charts, validation, formulas, numeric and null preservation, non-executable text')

p='/tmp/member-workouts.xlsx'
with zipfile.ZipFile(p) as z: assert z.testzip() is None
w=load_workbook(p)
assert w.sheetnames==['Medlemmer','Økter','Øvingar','Sett','Delresultat','Les meg','WOD-historikk','WOD-delar','WOD-dosering','WOD-planlagde sett','Plan mot faktisk','WOD-programdata']
assert w['Medlemmer']['B2'].value=='=1+1' and w['Medlemmer']['B2'].data_type=='s'
assert w['Sett']['J2'].value==6 and w['Sett']['K2'].value==55 and w['Sett']['P2'].value==330
assert w['Sett']['J3'].value==0 and w['Sett']['K3'].value is None
assert w['Sett'].auto_filter.ref and w['Sett'].freeze_panes=='A2'
print('Member workout workbook verified')

w=load_workbook('/tmp/member-wod-history.xlsx')
assert w['WOD-dosering'].max_row==4
assert w['WOD-dosering']['N2'].value==60
assert w['Plan mot faktisk']['O2'].value==60
assert w['Plan mot faktisk']['R2'].value==55
assert w['Plan mot faktisk']['T2'].value==-5
assert w['WOD-dosering'].auto_filter.ref and w['WOD-dosering'].freeze_panes=='A2'
print('Historical WOD programming workbook verified')

w=load_workbook('/tmp/member-readable-history.xlsx')
assert w.sheetnames==['Treningshistorikk','Øvingar og belastning']
assert w['Treningshistorikk']['D2'].value=='=WOD' and w['Treningshistorikk']['D2'].data_type=='s'
assert w['Treningshistorikk']['G2'].alignment.wrap_text
assert w['Øvingar og belastning']['H2'].alignment.wrap_text
assert w['Øvingar og belastning']['J2'].value==11
assert w['Øvingar og belastning']['K2'].value is None
assert w['Øvingar og belastning']['L2'].value=='55 / 60'
assert w['Øvingar og belastning']['M2'].value==630
assert w['Øvingar og belastning']['N3'].value==500
assert w['Øvingar og belastning'].freeze_panes=='A2'
print('Readable two-sheet training history workbook verified')

w=load_workbook('/tmp/member-status-full.xlsx')
assert w['Økter']['G2'].value=='Tidsgrense' and w['Økter']['K2'].value==180
assert w['Delresultat']['I1'].value=='Status' and w['Delresultat']['I2'].value=='Tidsgrense'
w=load_workbook('/tmp/member-status-readable.xlsx')
assert w['Treningshistorikk']['J2'].value.split(' · ')[0]=='Tidsgrense'
print('Time-cap status preserved in saved Excel cells without changing elapsed time')
