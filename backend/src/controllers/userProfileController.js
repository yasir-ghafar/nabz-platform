import { prisma } from "../config/db.js";



const createProfile = async (req, res) => {
    res
    .status(200)
    .json({message: "User Profile Controller says Hi!"});
}


export {
    createProfile
}