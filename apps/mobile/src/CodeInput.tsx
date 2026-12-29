import {useState} from "react";
import {Platform,StyleSheet,TextInput,View} from "react-native";
import {Text} from "../Type";
import {palette as c} from "../palette";
import {radius} from "./design";

// One editable value keeps paste, deletion and OS autofill atomic. The six
// visual cells follow the insertion point without remounting the keyboard.
export function CodeInput({value,disabled,onChange}:{value:string;disabled:boolean;onChange:(digits:string)=>void}){
 const [focused,focus]=useState(false);
 return <View style={{flexDirection:"row",gap:7,maxWidth:374,width:"100%",alignSelf:"center"}}>
  {Array.from({length:6},(_,i)=>{
   const active=focused&&i===Math.min(value.length,5);
   return <View key={i} pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{flex:1,aspectRatio:.83,alignItems:"center",justifyContent:"center",backgroundColor:c.surface,borderRadius:radius.field,borderWidth:active?2:1,borderColor:active?c.accent:c.strong}}>
    <Text style={{fontSize:23,fontWeight:"600",fontVariant:["tabular-nums"],color:c.ink}}>{value[i]}</Text>
   </View>
  })}
  <TextInput accessibilityLabel="Six-digit email code" autoFocus editable={!disabled} value={value}
   keyboardType="number-pad" keyboardAppearance={c.mode} caretHidden
   autoComplete={Platform.OS==="ios"?"one-time-code":"sms-otp"} autoCorrect={false}
   selection={{start:value.length,end:value.length}}
   onFocus={()=>focus(true)} onBlur={()=>focus(false)}
   onChangeText={text=>{const digits=text.replace(/\D/g,"");if(digits.length<=6||digits.length>=value.length+6)onChange(digits.slice(-6))}}
   style={[StyleSheet.absoluteFill,{color:"transparent",backgroundColor:"transparent"}]}/>
 </View>
}
