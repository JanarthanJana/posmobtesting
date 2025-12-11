const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

// Generate PDF Bill in Receipt Style
const generateBillPDF = async (billData) => {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ 
      margin: 20,
      size: [226.77, 841.89]
    });
    const fileName = `bill_${billData.bill_id}_${Date.now()}.pdf`;
    const filePath = path.join(__dirname, '../temp', fileName);

    const tempDir = path.join(__dirname, '../temp');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    const leftMargin = 20;
    const pageWidth = 226.77;
    const contentWidth = pageWidth - 40;

    // Business Name
    doc
      .fontSize(13)
      .font('Helvetica-Bold')
      .text(billData.business_name.toUpperCase(), leftMargin, 25, {
        width: contentWidth,
        align: 'center'
      });

    doc.moveDown(0.4);

    // Cashier Name (dynamic - from billData)
    const cashierDisplayName = billData.cashier_name || billData.owner_name || 'Staff';
    doc
      .fontSize(9)
      .font('Helvetica')
      .text(cashierDisplayName, leftMargin, doc.y, {
        width: contentWidth,
        align: 'center'
      });

    doc.moveDown(0.2);

    // Address
    doc
      .fontSize(8)
      .text(billData.business_address || '', leftMargin, doc.y, {
        width: contentWidth,
        align: 'center'
      });

    doc.moveDown(0.2);

    // Phone
    doc
      .fontSize(8)
      .text(billData.owner_phone || '', leftMargin, doc.y, {
        width: contentWidth,
        align: 'center'
      });

    doc.moveDown(0.6);

    // Separator (using simple dashes)
    doc.fontSize(7).text('----------------------------------------', leftMargin);
    doc.moveDown(0.4);

    // Date, Time, Cashier name (dynamic), Bill No
    const dateStr = new Date(billData.order_date).toLocaleDateString('en-GB');
    const timeStr = new Date(billData.order_date).toLocaleTimeString('en-GB', { 
      hour12: false, 
      hour: '2-digit', 
      minute: '2-digit' 
    });
    
    doc
      .fontSize(8)
      .font('Helvetica')
      .text(`${dateStr}  ${timeStr}  ${cashierDisplayName}  No ${billData.bill_id}`, leftMargin);

    doc.moveDown(0.4);

    // Separator
    doc.fontSize(7).text('----------------------------------------', leftMargin);
    doc.moveDown(0.5);

    // Items
    doc.fontSize(7).font('Helvetica');

    billData.products.forEach((item, index) => {
      const itemNo = (index + 1).toString();
      const itemName = item.product_name.length > 30 
        ? item.product_name.substring(0, 30) 
        : item.product_name;
      
      // Item name
      doc.text(`${itemNo}  ${itemName}`, leftMargin);
      
      // Quantity, Unit Price, Total
      const qtyStr = item.ordered_quantity.toString().padStart(6);
      const priceStr = item.unit_price.toFixed(2).padStart(12);
      const totalStr = item.ordered_total_price.toFixed(2).padStart(12);
      
      doc.text(`      ${qtyStr}       ${priceStr}   ${totalStr}`, leftMargin);
      doc.moveDown(0.2);
    });

    doc.moveDown(0.3);

    // Separator
    doc.fontSize(7).text('----------------------------------------', leftMargin);
    doc.moveDown(0.4);

    // Totals with right alignment
    const labelX = leftMargin;
    const valueX = pageWidth - 65;

    // Sub Total
    doc
      .fontSize(9)
      .font('Helvetica')
      .text('Sub Total', labelX, doc.y, { continued: false })
      .text(billData.total_price.toFixed(2), valueX, doc.y - 11, { width: 60, align: 'right' });

    doc.moveDown(0.3);

    // Net Total
    const netY = doc.y;
    doc
      .fontSize(9)
      .text('Net Total', labelX, netY, { continued: false })
      .text(billData.discounted_price.toFixed(2), valueX, netY, { width: 60, align: 'right' });

    doc.moveDown(0.4);

    // Discount (if applicable)
    if (billData.discounting_percentage > 0 && billData.discounting_price > 0) {
      const discY = doc.y;
      doc
        .fontSize(8)
        .text(`Discount (${billData.discounting_percentage.toFixed(0)}%)`, labelX, discY, { continued: false })
        .text(`-${billData.discounting_price.toFixed(2)}`, valueX, discY, { width: 60, align: 'right' });
      
      doc.moveDown(0.4);
    }

    // Balance (removed CARD text)
    const balY = doc.y;
    doc
      .fontSize(10)
      .font('Helvetica-Bold')
      .text('Balance', labelX, balY, { continued: false })
      .text(billData.discounted_price.toFixed(2), valueX, balY, { width: 60, align: 'right' });

    doc.moveDown(0.6);

    // Final separator
    doc.fontSize(7).font('Helvetica').text('========================================', leftMargin);
    doc.moveDown(0.4);

    // Thank you
    doc
      .fontSize(9)
      .text('Thank you!', leftMargin, doc.y, {
        width: contentWidth,
        align: 'center'
      });

    doc.end();

    stream.on('finish', () => resolve(filePath));
    stream.on('error', (err) => reject(err));
  });
};

// Send Bill Email
const sendBillEmail = async (transporter, customerEmail, customerName, billPdfPath, billData) => {
  const mailOptions = {
    from: `${billData.business_name} <${process.env.EMAIL_USER}>`,
    to: customerEmail,
    subject: `Invoice #${billData.bill_id} - ${billData.business_name}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background-color: #4CAF50; color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0;">
          <h2 style="margin: 0;">Invoice from ${billData.business_name}</h2>
        </div>
        
        <div style="border: 1px solid #ddd; border-top: none; padding: 20px; border-radius: 0 0 5px 5px;">
          <p>Dear <strong>${customerName}</strong>,</p>
          <p>Thank you for your order! Please find attached your invoice.</p>
          
          <div style="background-color: #f9f9f9; padding: 15px; border-left: 4px solid #4CAF50; margin: 20px 0;">
            <h3 style="margin-top: 0; color: #333;">Invoice Summary</h3>
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding: 5px 0;"><strong>Invoice Number:</strong></td>
                <td style="padding: 5px 0;">#${billData.bill_id}</td>
              </tr>
              <tr>
                <td style="padding: 5px 0;"><strong>Order Number:</strong></td>
                <td style="padding: 5px 0;">#${billData.order_no}</td>
              </tr>
              <tr>
                <td style="padding: 5px 0;"><strong>Date:</strong></td>
                <td style="padding: 5px 0;">${new Date(billData.order_date).toLocaleDateString()}</td>
              </tr>
              <tr>
                <td style="padding: 5px 0;"><strong>Cashier:</strong></td>
                <td style="padding: 5px 0;">${billData.cashier_name || 'Staff'}</td>
              </tr>
              <tr>
                <td style="padding: 5px 0;"><strong>Subtotal:</strong></td>
                <td style="padding: 5px 0;">Rs.${billData.total_price.toFixed(2)}</td>
              </tr>
              ${billData.discounting_percentage > 0 ? `
              <tr>
                <td style="padding: 5px 0;"><strong>Discount (${billData.discounting_percentage.toFixed(0)}%):</strong></td>
                <td style="padding: 5px 0; color: red;">-Rs.${billData.discounting_price.toFixed(2)}</td>
              </tr>
              ` : ''}
              <tr style="border-top: 2px solid #4CAF50;">
                <td style="padding: 10px 0 5px 0;"><strong>Total Amount:</strong></td>
                <td style="padding: 10px 0 5px 0; font-size: 18px; color: #4CAF50;"><strong>Rs.${billData.discounted_price.toFixed(2)}</strong></td>
              </tr>
            </table>
          </div>
          
          <p>If you have any questions regarding this invoice, please don't hesitate to contact us.</p>
          
          <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; color: #666; font-size: 12px;">
            <p style="margin: 5px 0;"><strong>${billData.business_name}</strong></p>
            <p style="margin: 5px 0;">${billData.business_address}</p>
            <p style="margin: 5px 0;">${billData.owner_phone}</p>
          </div>
        </div>
        
        <div style="text-align: center; margin-top: 20px; color: #999; font-size: 11px;">
          <p>This is an automated email. Please do not reply directly to this message.</p>
        </div>
      </div>
    `,
    attachments: [{
      filename: `Invoice_${billData.bill_id}.pdf`,
      path: billPdfPath,
    }],
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent:', info.messageId);
    fs.unlinkSync(billPdfPath);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Email sending failed:', error);
    throw error;
  }
};

// Main function
const generateAndSendBill = async (transporter, billData) => {
  try {
    if (!billData.customer_email) {
      throw new Error('Customer email is required');
    }
    
    console.log('Generating PDF bill...');
    const billPdfPath = await generateBillPDF(billData);
    console.log('PDF generated at:', billPdfPath);
    
    console.log('Sending email to:', billData.customer_email);
    const result = await sendBillEmail(
      transporter,
      billData.customer_email,
      billData.customer_name,
      billPdfPath,
      billData
    );
    console.log('Email sent successfully');
    
    return result;
  } catch (error) {
    console.error('Error generating/sending bill:', error);
    throw error;
  }
};

module.exports = { generateAndSendBill };