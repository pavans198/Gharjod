import { tellAdmins } from '../notify.js';
import {Router} from 'express';import {rateLimit} from 'express-rate-limit';import {pool} from '../db.js';import {auth,admin,lister} from '../middleware/auth.js';
const router=Router();
router.post('/', tellAdmins);
router.put('/:id', tellAdmins);
router.get('/',async(req,res)=>{try{const {purpose,type,location,maxPrice}=req.query;let sql='SELECT p.*,u.name AS agent_name,u.role AS lister_role FROM properties p LEFT JOIN users u ON p.user_id=u.id WHERE p.status=?';const args=['approved'];if(purpose&&purpose!=='All') {sql+=' AND p.purpose=?';args.push(purpose);}if(type&&type!=='All types'){sql+=' AND p.property_type=?';args.push(type);}if(location){sql+=' AND p.location LIKE ?';args.push('%'+location+'%');}if(maxPrice){sql+=' AND p.price<=?';args.push(Number(maxPrice));}sql+=' ORDER BY p.created_at DESC';const [rows]=await pool.execute(sql,args);res.json(rows);}catch{res.status(500).json({message:'Could not fetch listings'});}});
router.get('/mine', auth, lister, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT *
       FROM properties
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [req.user.id]
    );

    res.json(rows);
  } catch (error) {
    console.error('My listings error:', error);
    res.status(500).json({ message: 'Could not fetch your listings' });
  }
});
// one number at a time, 30 an hour from one address
const phoneLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 30, message: { message: 'Too many number requests. Try again after an hour.' } });
router.get('/:id/phone', phoneLimit, auth, async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT u.phone FROM properties p JOIN users u ON u.id = p.user_id WHERE p.id = ? AND p.status = ?', [Number(req.params.id) || 0, 'approved']);
    if (!rows.length || !rows[0].phone) return res.status(404).json({ message: 'Phone number is not available.' });
    res.json({ phone: rows[0].phone });
  } catch (error) { console.error('Phone error:', error.message); res.status(500).json({ message: 'Could not load the number' }); }
});
router.get('/:id',async(req,res)=>{try{const [r]=await pool.execute('SELECT p.*,u.name AS agent_name,u.role AS lister_role FROM properties p LEFT JOIN users u ON p.user_id=u.id WHERE p.id=? AND p.status="approved"',[req.params.id]);if(!r.length)return res.status(404).json({message:'Listing not found'});res.json(r[0]);}catch{res.status(500).json({message:'Could not fetch listing'});}});
router.post('/',auth,lister,async(req,res,next)=>{try{
  const [[u]]=await pool.execute('SELECT phone FROM users WHERE id=?',[req.user.id]);
  if(String(u?.phone||'').replace(/\D/g,'').length>=10)return next();
  const phone=String(req.body?.phone||'').trim(); // needPhone
  if(!/^[6-9]\d{9}$/.test(phone))return res.status(400).json({message:'Add your 10 digit mobile number to list a property'});
  const [t]=await pool.execute('SELECT id FROM users WHERE phone=? AND id<>?',[phone,req.user.id]);
  if(t.length)return res.status(409).json({message:'This number is on another account'});
  await pool.execute('UPDATE users SET phone=? WHERE id=?',[phone,req.user.id]);
  next();
}catch{res.status(500).json({message:'Something went wrong'});}},async(req,res)=>{try{const b=req.body||{};if(!b.title||!b.location||!b.price||!b.purpose||!b.property_type)return res.status(400).json({message:'Title, location, price, purpose and property type required'});const [r]=await pool.execute('INSERT INTO properties(user_id,title,description,purpose,property_type,price,area_sqft,bedrooms,bathrooms,location,image_url) VALUES(?,?,?,?,?,?,?,?,?,?,?)',[req.user.id,b.title,b.description||'',b.purpose,b.property_type,Number(b.price),b.area_sqft||null,b.bedrooms||0,b.bathrooms||0,b.location,b.image_url||null]);res.status(201).json({message:'Listing submitted for admin approval',id:r.insertId});}catch{res.status(500).json({message:'Could not submit listing'});}});
router.put('/:id', auth, lister, async (req, res) => {
  try {
    const b = req.body || {};

    if (!b.title || !b.location || !b.price || !b.purpose || !b.property_type) {
      return res.status(400).json({
        message: 'Title, location, price, purpose and property type required'
      });
    }

    const [result] = await pool.execute(
      `UPDATE properties
       SET title = ?, description = ?, purpose = ?, property_type = ?,
           price = ?, area_sqft = ?, bedrooms = ?, bathrooms = ?,
           location = ?, image_url = ?, status = 'pending'
       WHERE id = ? AND user_id = ?`,
      [
        b.title,
        b.description || '',
        b.purpose,
        b.property_type,
        Number(b.price),
        b.area_sqft || null,
        b.bedrooms || 0,
        b.bathrooms || 0,
        b.location,
        b.image_url || null,
        req.params.id,
        req.user.id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: 'Property not found or you do not own it'
      });
    }

    res.json({ message: 'Listing updated and sent for approval' });
  } catch (error) {
    console.error('Update property error:', error);
    res.status(500).json({ message: 'Could not update listing' });
  }
});
router.get('/admin/pending',auth,admin,async(req,res)=>{try{const [r]=await pool.execute('SELECT p.*,u.name AS agent_name,u.email,u.role AS lister_role FROM properties p LEFT JOIN users u ON p.user_id=u.id WHERE p.status="pending" ORDER BY p.created_at');res.json(r);}catch(e){console.error('Admin pending error:',e);res.status(500).json({message:'Could not load pending listings'});}});
router.patch('/:id/status',auth,admin,async(req,res)=>{try{const {status}=req.body||{};if(!['approved','rejected'].includes(status))return res.status(400).json({message:'Status must be approved or rejected'});await pool.execute('UPDATE properties SET status=? WHERE id=?',[status,req.params.id]);res.json({message:`Listing ${status}`});}catch(e){console.error('Status update error:',e);res.status(500).json({message:'Could not update status'});}});
router.delete('/:id', auth, lister, async (req, res) => {
  try {
    const [result] = await pool.execute(
      'DELETE FROM properties WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: 'Property not found or you do not own it'
      });
    }

    res.json({ message: 'Listing deleted successfully' });
  } catch (error) {
    console.error('Delete property error:', error);
    res.status(500).json({ message: 'Could not delete listing' });
  }
});
export default router;





