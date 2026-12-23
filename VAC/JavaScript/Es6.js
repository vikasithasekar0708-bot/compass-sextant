//1).variable

//1.1
//const name='vikas';
//console.log(name)

//1.2let
//let count=2;
//console.log(count)

//1.3 var
// var counter=20;
// console.log(counter)

//2). arrow function
// function add8(a,b){
//     return a+b;
//  }
//  console.log(add(10,20))
// 2.ii
// var add=(a,b)=>{
//     return a+b;
// }
// console.log(add(10,8))

//3). scoping
// var a=10;
// console.log(a)
// let c=20;{
// console.log(c)}
// var b=30;{
// console.log(b)}

//4).spread operator
//  var kprcas=[1,2,3]  
//  var vetias=[4,5,6]
//  var nehru=[7,8,9]
//  var bharathiyar =[...kprcas,...vetias,...nehru]
//  console.log(bharathiyar)

//5). de structuring operators
// var arr=[1,2,3,4,5]
// var[a,b,c]=arr
// console.log(a,b,c)

//6).Rest operator-it is reverse of spread operator ---------> important for interview point
// function restfunction(...arr){
//     [name,clg,vac]=arr[0],arr[1],arr[2]
//     console.log(name,clg,vac);
// }
// arr=["KSP","Kprcas","Mern"]
// restfunction(arr)

//7).ternary operator
//  a=5
//  b=3
//  console.log((a<b)?a:b)
//  //hoisting

 //8.1 variable hoistingm
//  console.log(a)
//  var a=9
//  console.log(a)

// //8.2functional hoisting
//Functional hoisting 
// // disadvantage it doesn't show prompting and arrow function doesn't support hoisting
// add(10,20)
// function add(a,b){
//     console.log(a+b);
// }

//9). promise
// var votingEligibility= (age) =>{
//         return new Promise((resolve,reject)=>{ //promise is a class , it takes two parameters resolve and reject
//             //here it responds immediately
//             if (age >= 18) {
//                 resolve("You are eligible to vote");
//             } else {
//                 reject(new Error("You are not eligible to vote"));
//             }
//         //2000ms=2seconds
//         });
//     }
// votingEligibility(20).then((message)=>{
//     console.log(message);
// }).catch((message)=>{
//     console.error(message); //red color output
// });

//Homework
 //1.set timeout 
 //2.useremail->userpassword->login //if error display invalid user

//1.setTimeout
//  var votingEligibility= (age) =>{
//         return new Promise((resolve,reject)=>{ //promise is a class , it takes two parameters resolve and reject
//             setTimeout(() => {
//             if (age >= 18) {
//                 resolve("You are eligible to vote");
//             } else {
//                 reject(new Error("You are not eligible to vote"));
//             }
//         }, 3000); //3000ms=3seconds
//         });
//     }
//     votingEligibility(69).then((message)=>{
//     console.log(message);
// }).catch((message)=>{
//     console.error(message); //red color output
// });

//     //2.useremail->userpassword->login //if error display invalid user
//  const loginUser = (email, password) => {
//     return new Promise((resolve, reject) => {
//         console.log("Checking credentials...");
//         //here taking time cause it checks the credentials from database so it takes time to check
//         // Simulate a 2-second network delay
//         setTimeout(() => {
           
//             if (email === "user@email.com" && password === "secret123") {
//                 resolve("Login successful! Welcome back.");
//             } else {
//                 reject(new Error("Invalid user"));
//             }
//         }, 2000);
//     });
// };
// //function called by another function is called callback function

// //callback function using normal function
// function abc(cb){
//     cb("Hello");//hidden message
// }
// function cb(data){
//     console.log(data);
// }
// abc(cb);

// //callback function using arrow function
// function user(db){
//     setTimeout(()=>{ //setTimeout is used to delay the execution of code , anonymous function is used to call the db function after 2 sec
//         db("My password is 1234");
//     },2000); //2000ms=2sec
// }
// function db(data){
//     console.log(data);
// }
// user(db);
function checkAge(age){
    return new Promise((ageAccepted, ageRejected) => {
        setTimeout(() => {
        if (age <18) {
            ageRejected("don't have voting eligibility");
        } else {
            ageAccepted("Have voting eligibility");
        }
    }, 3000);
});
}
async function verifyAge(age){
    try{
        const res = await checkAge(age);
        console.log(res);    }
   catch(err){
    console.log(err);
}finally{
    console.log("Verification process completed.");
}
}
verifyAge(18);