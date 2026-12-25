package no.garasjegym.start;
import java.util.Locale;
final class RowData {
 int elapsed=-1,dm=-1,pace=-1,rate=-1,hr=-1,power=-1,kcal=-1;
 static int u16(byte[] b,int i){return (b[i]&255)+((b[i+1]&255)<<8);}
 static int u24(byte[] b,int i){return u16(b,i)+((b[i+2]&255)<<16);}
 boolean read(int id,byte[] b){
  if(b==null)return false;
  if(id==0x31&&b.length>=6){
   int t=u24(b,0);
   if(t<elapsed)pace=rate=hr=power=kcal=-1;
   elapsed=t;dm=u24(b,3);
  }else if(id==0x32&&b.length>=9){
   rate=b[5]&255;hr=b[6]&255;if(hr==255||hr==0)hr=-1;
   pace=u16(b,7);if(pace==65535||pace==0)pace=-1;
  }else if(id==0x33&&b.length>=8){
   power=u16(b,4);kcal=u16(b,6);
  }else return false;
  return true;
 }
 static String time(int cs){return cs<0?"—":String.format(Locale.ROOT,"%d:%02d.%d",cs/6000,cs/100%60,cs/10%10);}
}

