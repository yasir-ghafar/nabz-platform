import { prisma } from "../config/db.js";
import bcrypt from "bcryptjs";
import { generateToken } from "../utils/generateTokenHelper.js";



const hello = async (req, res) => {
    res
    .status(200)
    .json({message: "Auth module says Hi!"});
}

const register = async (req, res) => {
    console.log(req.body);
    const { name, email, phone, password } = req.body;

    // check if user already exists
    const emailExists = await prisma.user.findUnique({
        where: { email: email }
    });

    if (emailExists) {
        res
        .status(400)
        .json({error: "User already exists with this Email"})
        return;
    };

    const numberExists = await prisma.user.findUnique({
        where: {phone: phone}
    });

    if (numberExists) {
        res
        .status(400)
        .json({error: "User already exists with this Phone Number"})
        return;
    }


    // Hash password

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // create user
    const user = await prisma.user.create({
        data: {
            name: name,
            email: email,
            phone: phone,
            password: hashedPassword
        }
    });

    // generate JWT Token
    const token = generateToken(user.id, res);

    res
    .status(201)
    .json({
        status: "success",
        data: {
            user: {
                id: user.id,
                name: user.name,
                email: user.email
            }
        },
        token
    });

}

const login = async (req, res) => {
    const { phone, password } = req.body;

    const user = await prisma.user.findUnique({
        where: { phone: phone }
    });

    if (!user) {
        res
        .status(401)
        .json({error: "Invalid Phone Number or Password"});
        return;
    }

    // verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
        res
        .status(401)
        .json({error: "Invalid Phone Number or Password"})
        return;
    }

    // generate JWT token
    const token = generateToken(user.id, res);


    res
    .status(201)
    .json({
        status: "success",
        data: {
            user: {
                id: user.id,
                email: user.email
            }
        },
        token
    })

}

const logout = async (req, res) => {
    res.cookie("jwt", "", {
        httpOnly: true,
        expires: new Date(0)
    });

    res
    .status(200)
    .json({
        status: "success",
        message: "Logged out successfully",
    });
}


export { hello, register, login, logout }