package no.garasjegym.probe;

import java.io.*;
import java.util.Arrays;
import java.util.concurrent.TimeUnit;

/** Lock-step frames. Only the tablet asks for input. No retries of actions. */
final class Wire {
 static final String[] phases={"idle","ready","prepare","work","rest","paused","done"};
 static final String[] labels={"Opne GG-klokka","Klar","Gjer klar","Arbeid","Kvile","Pause","Ferdig"};
 volatile int phase, result;
 private int next;
 private long queued;
 static long now(){return TimeUnit.NANOSECONDS.toMillis(System.nanoTime());}
 synchronized boolean offer(int key){
  if(key<1||key>3||next!=0)return false;
  queued=now();next=key;return true;
 }
 synchronized int take(){
  int k=next;next=0;return now()-queued<700?k:0;
 }
 synchronized int receipt(){int value=result;result=0;return value;}
 void setPhase(String value){phase=Math.max(0,Arrays.asList(phases).indexOf(value));}
 interface Listener{void receive(int phase,int code);}
 void frame(boolean tablet,DataInputStream in,DataOutputStream out,Listener listener)throws IOException{
  if(tablet){
   long start=now();
   out.writeByte(0x78);out.writeByte(phase);out.writeByte(receipt());out.flush();
   if(in.readUnsignedByte()!=0x79)throw new IOException();
   int key=in.readUnsignedByte();
   if(key>3)throw new IOException();
   if(key!=0){
    if(now()-start<900)listener.receive(phase,key);
    else result=2;
   }
  }else{
   if(in.readUnsignedByte()!=0x78)throw new IOException();
   int p=in.readUnsignedByte(),r=in.readUnsignedByte();
   if(p>=phases.length||r>3)throw new IOException();
   phase=p;
   out.writeByte(0x79);out.writeByte(take());out.flush();
   listener.receive(p,r);
  }
 }
}
