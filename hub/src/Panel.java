package no.garasjegym.start;
import java.util.*;
final class Panel {
 static String[] start(boolean keep){return keep?new String[]{"DIS","CONNECT","STP"}:new String[]{"DIS","CONNECT","LIG","CLE","LIG","STP"};}
 static byte[] cmd(String word){
  byte[] b=new byte[1024];b[0]=67;b[1]=82;b[2]=84;
  for(int i=0;i<word.length();i++)b[5+i]=(byte)word.charAt(i);
  return b;
 }
 static List<byte[]> image(int id,byte[] jpg){
  if(id<1||id>6||jpg.length<4||jpg.length>65535)throw new IllegalArgumentException();
  List<byte[]> list=new ArrayList<>();
  byte[] header=cmd("BAT");
  header[10]=(byte)(jpg.length>>8);header[11]=(byte)jpg.length;header[12]=(byte)id;
  list.add(header);
  for(int offset=0;offset<jpg.length;offset+=1024){
   byte[] chunk=new byte[1024];
   System.arraycopy(jpg,offset,chunk,0,Math.min(1024,jpg.length-offset)); list.add(chunk);
  }
  return list;
 }
 static boolean dial(int code){
  int pair=code&254;return pair==0x50||pair==0x60||pair==0x90;
 }
 static int route(int raw,int clockwise){
  if(!dial(raw)||!dial(clockwise))return raw;
  if(raw==clockwise)return 0x91;
  if(raw==(clockwise^1))return 0x90;
  if((raw&254)==0x90)return (clockwise&254)|(raw&1);
  return raw;
 }
 static int action(int key){
  if(key>=1&&key<=6)return key;
  switch(key){
   case 0x25:return 1;case 0x30:return 2;case 0x31:return 3;
   case 0x50:case 0x60:case 0x90:return 4;case 0x33:return 5;case 0x51:case 0x61:case 0x91:return 6;
   default:return 0;
  }
 }
}

